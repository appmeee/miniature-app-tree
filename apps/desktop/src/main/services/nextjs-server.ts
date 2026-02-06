import { spawn, ChildProcess, execSync } from "child_process";
import { createServer } from "http";
import { join } from "path";
import { existsSync } from "fs";
import { EventEmitter } from "events";
import { app } from "electron";

export interface NextServerConfig {
  port?: number;
  hostname?: string;
}

export interface NextServerStatus {
  running: boolean;
  port: number | null;
  url: string | null;
  error: string | null;
}

export class EmbeddedNextServer extends EventEmitter {
  private serverProcess: ChildProcess | null = null;
  private port: number | null = null;
  private isRunning = false;
  private isDev: boolean;

  constructor() {
    super();
    this.isDev = process.env.NODE_ENV === "development" || !app.isPackaged;
  }

  /**
   * Find Node.js binary path
   */
  private findNodeBinary(): string {
    // Common Node.js locations on macOS/Linux
    const possiblePaths = [
      "/usr/local/bin/node",
      "/opt/homebrew/bin/node",
      "/usr/bin/node",
      "/opt/local/bin/node",
    ];

    // Try to find node in PATH first
    try {
      const nodePath = execSync("which node", { encoding: "utf8" }).trim();
      if (nodePath && existsSync(nodePath)) {
        return nodePath;
      }
    } catch {
      // which command failed, try direct paths
    }

    // Try known paths
    for (const path of possiblePaths) {
      if (existsSync(path)) {
        return path;
      }
    }

    throw new Error(
      "Node.js not found. Please install Node.js to run this application. " +
        "Download from https://nodejs.org/",
    );
  }

  /**
   * Safe logging that won't crash on EPIPE errors
   */
  private safeLog(message: string): void {
    try {
      console.log(message);
    } catch (error) {
      // Ignore EPIPE and other logging errors
      if (error && (error as any).code !== "EPIPE") {
        // Only log non-EPIPE errors to stderr
        try {
          console.error("Logging error:", error);
        } catch {
          // Even stderr might be broken, ignore
        }
      }
    }
  }

  /**
   * Check if a specific port is available
   */
  private async isPortAvailable(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const testServer = createServer();
      testServer.once("error", () => resolve(false));
      testServer.once("listening", () => {
        testServer.close(() => resolve(true));
      });
      testServer.listen(port, "0.0.0.0");
    });
  }

  /**
   * Find an available port starting from the preferred port
   * Checks both the HTTPS port and internal HTTP port (port + 1)
   */
  private async findAvailablePort(startPort: number): Promise<number> {
    for (let port = startPort; port <= startPort + 10; port++) {
      const httpsAvailable = await this.isPortAvailable(port);
      const httpAvailable = await this.isPortAvailable(port + 1);

      if (httpsAvailable && httpAvailable) {
        return port;
      }
    }

    throw new Error("Could not find available port pair");
  }

  /**
   * Get paths for the Next.js standalone build
   */
  private getServerPaths(): {
    serverScript: string;
    cwd: string;
    certsDir: string;
  } {
    if (this.isDev) {
      // In development, we don't use this class - dev uses external server
      throw new Error(
        "EmbeddedNextServer should not be used in development mode",
      );
    }

    // In production, use the HTTPS wrapper
    const resourcesPath = process.resourcesPath || app.getAppPath();

    // HTTPS wrapper script
    const httpsWrapper = join(resourcesPath, "https-wrapper.mjs");
    const certsDir = join(resourcesPath, "certs");

    if (existsSync(httpsWrapper)) {
      return {
        serverScript: httpsWrapper,
        cwd: resourcesPath,
        certsDir,
      };
    }

    // Fallback to direct server.js (HTTP only)
    const webDir = join(resourcesPath, "web");
    const possibleServerPaths = [
      join(webDir, "apps", "web", "server.js"),
      join(webDir, "server.js"),
    ];

    for (const serverPath of possibleServerPaths) {
      if (existsSync(serverPath)) {
        return {
          serverScript: serverPath,
          cwd: join(serverPath, ".."),
          certsDir,
        };
      }
    }

    throw new Error(
      `Next.js server not found. Checked: ${httpsWrapper}, ${possibleServerPaths.join(", ")}`,
    );
  }

  // Ready signal emitted by https-wrapper.mjs when HTTPS proxy is listening
  private readonly READY_SIGNAL = "__HTTPS_SERVER_READY__";

  /**
   * Wait for the server to emit the ready signal
   * This is more reliable than polling because:
   * 1. No network requests needed
   * 2. No authentication required
   * 3. No database dependency
   * 4. Instant notification when ready
   */
  private waitForReadySignal(timeout = 60000): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(
          new Error(
            "Server failed to start within timeout (no ready signal received)",
          ),
        );
      }, timeout);

      // The ready signal will be detected in the stdout handler set up in start()
      // We store the resolve/reject callbacks to be called when the signal is detected
      this.readyResolve = () => {
        clearTimeout(timeoutId);
        resolve();
      };
      this.readyReject = (error: Error) => {
        clearTimeout(timeoutId);
        reject(error);
      };
    });
  }

  // Callbacks for ready signal detection
  private readyResolve: (() => void) | null = null;
  private readyReject: ((error: Error) => void) | null = null;

  /**
   * Start the Next.js server as a child process
   */
  async start(config: NextServerConfig = {}): Promise<string> {
    if (this.isRunning) {
      this.safeLog("[NextServer] Server already running");
      return this.getUrl()!;
    }

    // Bind to 0.0.0.0 to accept both localhost and 127.0.0.1
    // NEXTAUTH_URL is set to localhost for OAuth redirect compatibility
    const { port: preferredPort = 3000, hostname = "0.0.0.0" } = config;

    try {
      // Find available port
      this.port = await this.findAvailablePort(preferredPort);
      this.safeLog(`[NextServer] Found available port: ${this.port}`);

      const { serverScript, cwd, certsDir } = this.getServerPaths();
      this.safeLog(`[NextServer] Starting server from: ${serverScript}`);
      this.safeLog(`[NextServer] Working directory: ${cwd}`);

      // Find system Node.js binary (NOT process.execPath which is Electron)
      const nodeBinary = this.findNodeBinary();
      this.safeLog(`[NextServer] Using Node.js: ${nodeBinary}`);

      // Spawn the HTTPS server wrapper
      // Use local.appmeee.com for OAuth redirect compatibility (not localhost)
      const authUrl = `https://local.appmeee.com:${this.port}`;
      this.serverProcess = spawn(nodeBinary, [serverScript], {
        cwd,
        env: {
          ...process.env,
          PORT: String(this.port),
          HOSTNAME: hostname,
          NODE_ENV: "production",
          CERTS_DIR: certsDir,
          // Important: Set NEXTAUTH_URL to local.appmeee.com for OAuth redirects
          NEXTAUTH_URL: authUrl,
          AUTH_URL: authUrl,
        },
        stdio: ["ignore", "pipe", "pipe"],
      });

      // Log server output and detect ready signal
      this.serverProcess.stdout?.on("data", (data) => {
        const output = data.toString().trim();

        // Check for ready signal from https-wrapper
        if (output.includes(this.READY_SIGNAL)) {
          this.safeLog("[NextServer] Received ready signal from HTTPS wrapper");
          if (this.readyResolve) {
            this.readyResolve();
            this.readyResolve = null;
            this.readyReject = null;
          }
        }

        // Prevent logging lines that already have our prefix to avoid recursion
        if (
          !output.includes("[NextServer]") &&
          !output.includes("[App]") &&
          output.length > 0
        ) {
          this.safeLog(`[NextServer] ${output}`);
        }
      });

      this.serverProcess.stderr?.on("data", (data) => {
        const error = data.toString().trim();
        if (
          !error.includes("[NextServer]") &&
          !error.includes("[App]") &&
          error.length > 0
        ) {
          this.safeLog(`[NextServer Error] ${error}`);
        }
      });

      this.serverProcess.on("exit", (code) => {
        this.safeLog(`[NextServer] Server process exited with code ${code}`);
        this.isRunning = false;
        this.serverProcess = null;
        this.emit("stopped");

        // If we were waiting for ready signal, reject the promise
        if (this.readyReject) {
          this.readyReject(
            new Error(`Server process exited with code ${code} before ready`),
          );
          this.readyResolve = null;
          this.readyReject = null;
        }
      });

      this.serverProcess.on("error", (error) => {
        this.safeLog(`[NextServer] Server process error: ${error.message}`);
        this.emit("error", error);
      });

      // Wait for server to emit ready signal
      this.safeLog("[NextServer] Waiting for server ready signal...");
      await this.waitForReadySignal();

      this.isRunning = true;
      this.safeLog(
        `[NextServer] Server listening on http://${hostname}:${this.port}`,
      );
      this.emit("started", { port: this.port, url: this.getUrl() });

      return this.getUrl()!;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.safeLog(`[NextServer] Failed to start: ${message}`);
      this.emit("error", error);

      // Clean up on failure
      if (this.serverProcess) {
        this.serverProcess.kill();
        this.serverProcess = null;
      }

      throw error;
    }
  }

  /**
   * Stop the server
   */
  async stop(): Promise<void> {
    if (!this.isRunning || !this.serverProcess) {
      return;
    }

    this.safeLog("[NextServer] Stopping server...");

    return new Promise((resolve) => {
      if (this.serverProcess) {
        this.serverProcess.once("exit", () => {
          this.safeLog("[NextServer] Server stopped");
          this.isRunning = false;
          this.serverProcess = null;
          this.port = null;
          this.emit("stopped");
          resolve();
        });

        // Send SIGTERM for graceful shutdown
        this.serverProcess.kill("SIGTERM");

        // Force kill after timeout
        setTimeout(() => {
          if (this.serverProcess) {
            this.safeLog("[NextServer] Force killing server...");
            this.serverProcess.kill("SIGKILL");
          }
        }, 5000);
      } else {
        this.isRunning = false;
        resolve();
      }
    });
  }

  /**
   * Get the server URL
   */
  getUrl(): string | null {
    if (!this.isRunning || !this.port) {
      return null;
    }
    // Use local.appmeee.com instead of localhost for proper OAuth/cookie handling
    return `https://local.appmeee.com:${this.port}`;
  }

  /**
   * Get the current server status
   */
  getStatus(): NextServerStatus {
    return {
      running: this.isRunning,
      port: this.port,
      url: this.getUrl(),
      error: null,
    };
  }

  /**
   * Check if server is running
   */
  isServerRunning(): boolean {
    return this.isRunning;
  }
}

// Singleton instance
let serverInstance: EmbeddedNextServer | null = null;

export function getNextServer(): EmbeddedNextServer {
  if (!serverInstance) {
    serverInstance = new EmbeddedNextServer();
  }
  return serverInstance;
}
