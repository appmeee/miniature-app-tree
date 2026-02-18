import { BrowserWindow, session } from "electron";
import { EventEmitter } from "events";

export interface DiscordLoginResult {
  success: boolean;
  token?: string;
  error?: string;
}

export interface DiscordLoginEvents {
  "login-started": () => void;
  "login-success": (token: string) => void;
  "login-error": (error: string) => void;
  "login-cancelled": () => void;
}

/**
 * Discord Browser Login Service
 *
 * Opens a BrowserWindow to Discord's login page, allows the user to log in normally,
 * then extracts the authentication token from the browser session.
 *
 * This approach is similar to what Beeper and Element use for Discord integration,
 * and is necessary because Discord's API doesn't support third-party OAuth.
 */
export class DiscordLoginService extends EventEmitter {
  private loginWindow: BrowserWindow | null = null;
  private isLoggingIn = false;
  private loginTimeout: NodeJS.Timeout | null = null;
  private capturedToken: string | null = null;
  private resolveLogin: ((result: DiscordLoginResult) => void) | null = null;

  // Discord session partition - keeps Discord login isolated
  private readonly DISCORD_PARTITION = "persist:discord-login";

  /**
   * Start the Discord browser login flow
   * Captures the token from the Authorization header in network requests
   */
  async startBrowserLogin(): Promise<DiscordLoginResult> {
    if (this.isLoggingIn) {
      return { success: false, error: "Login already in progress" };
    }

    this.isLoggingIn = true;
    this.capturedToken = null;
    this.emit("login-started");

    return new Promise((resolve) => {
      this.resolveLogin = resolve;

      try {
        // Get the session for Discord partition
        const discordSession = session.fromPartition(this.DISCORD_PARTITION);

        // IMPORTANT: Remove any CSP restrictions for the Discord login window
        // Discord's website needs to run its own scripts and connect to its own services
        // (Sentry, remote-auth-gateway, etc.) without interference from our CSP
        discordSession.webRequest.onHeadersReceived((details, callback) => {
          // Remove our CSP headers and let Discord use their own
          const responseHeaders = { ...details.responseHeaders };
          // Delete any CSP we might have added (case-insensitive)
          Object.keys(responseHeaders).forEach((key) => {
            if (key.toLowerCase() === "content-security-policy") {
              delete responseHeaders[key];
            }
          });
          callback({ responseHeaders });
        });

        // Intercept network requests to capture the Authorization header
        // This is the most reliable method to get the Discord token
        discordSession.webRequest.onBeforeSendHeaders(
          {
            urls: ["https://discord.com/api/*", "https://*.discord.com/api/*"],
          },
          (details, callback) => {
            const authHeader = details.requestHeaders["Authorization"];

            // Discord tokens don't start with "Bot " (that's for bot tokens)
            if (
              authHeader &&
              !authHeader.startsWith("Bot ") &&
              !this.capturedToken
            ) {
              console.log(
                "[Discord Login] Token captured from Authorization header!",
              );
              this.capturedToken = authHeader;

              // Give a small delay to let Discord finish loading, then close
              setTimeout(() => {
                if (this.capturedToken && this.resolveLogin) {
                  const token = this.capturedToken;
                  this.cleanup();
                  this.emit("login-success", token);
                  this.resolveLogin({ success: true, token });
                  this.resolveLogin = null;
                }
              }, 1000);
            }

            callback({ requestHeaders: details.requestHeaders });
          },
        );

        // Create a browser window for Discord login
        this.loginWindow = new BrowserWindow({
          width: 900,
          height: 700,
          title: "Sign in to Discord",
          webPreferences: {
            // Use a persistent partition to keep Discord session
            partition: this.DISCORD_PARTITION,
            nodeIntegration: false,
            contextIsolation: true,
            // Allow Discord's scripts to run
            webSecurity: true,
          },
          // Clean window style
          autoHideMenuBar: true,
          resizable: true,
          center: true,
        });

        // Set up timeout (5 minutes)
        this.loginTimeout = setTimeout(
          () => {
            this.cleanup();
            const error = "Login timed out";
            this.emit("login-error", error);
            if (this.resolveLogin) {
              this.resolveLogin({ success: false, error });
              this.resolveLogin = null;
            }
          },
          5 * 60 * 1000,
        );

        // Handle window closed by user
        this.loginWindow.on("closed", () => {
          if (this.isLoggingIn && this.resolveLogin) {
            // Check if we captured a token before window closed
            if (this.capturedToken) {
              const token = this.capturedToken;
              this.cleanup();
              this.emit("login-success", token);
              this.resolveLogin({ success: true, token });
            } else {
              this.cleanup();
              this.emit("login-cancelled");
              this.resolveLogin({
                success: false,
                error: "Login cancelled by user",
              });
            }
            this.resolveLogin = null;
          }
        });

        // Monitor navigation for logging purposes
        this.loginWindow.webContents.on("did-navigate", (_, url) => {
          console.log(`[Discord Login] Navigated to: ${url}`);

          // Check if user has reached the Discord app (logged in successfully)
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[Discord Login] User logged in, waiting for API request to capture token...",
            );
          }
        });

        // Allowed domains for Discord login flow
        const allowedDomains = [
          "discord.com",
          "discordapp.com",
          "discord.gg",
          "hcaptcha.com",
          "google.com",
          "apple.com",
        ];
        const isAllowedHost = (
          hostname: string,
          allowedDomain: string,
        ): boolean => {
          return (
            hostname === allowedDomain || hostname.endsWith(`.${allowedDomain}`)
          );
        };
        const isAllowedUrl = (urlStr: string): boolean => {
          try {
            const parsedUrl = new URL(urlStr);
            return allowedDomains.some((domain) =>
              isAllowedHost(parsedUrl.hostname, domain),
            );
          } catch {
            return false;
          }
        };

        // Handle new window requests - keep them in this window
        this.loginWindow.webContents.setWindowOpenHandler(({ url }) => {
          console.log("[Discord Login] New window requested");
          if (isAllowedUrl(url)) {
            this.loginWindow?.loadURL(url);
          }
          return { action: "deny" };
        });

        // Prevent navigation to external URLs
        this.loginWindow.webContents.on("will-navigate", (event, url) => {
          console.log("[Discord Login] Navigation requested");
          if (!isAllowedUrl(url)) {
            console.log("[Discord Login] Blocking external navigation");
            event.preventDefault();
          }
        });

        // Load Discord login page
        this.loginWindow.loadURL("https://discord.com/login");
      } catch (error) {
        this.cleanup();
        const message =
          error instanceof Error ? error.message : "Failed to start login";
        this.emit("login-error", message);
        if (this.resolveLogin) {
          this.resolveLogin({ success: false, error: message });
          this.resolveLogin = null;
        }
      }
    });
  }

  /**
   * Check if the URL indicates successful login (used for logging)
   */
  private isLoggedInUrl(url: string): boolean {
    return (
      url.includes("discord.com/app") ||
      url.includes("discord.com/channels") ||
      url.includes("discord.com/guild-discovery") ||
      url.includes("discord.com/store")
    );
  }

  /**
   * Cancel the current login attempt
   */
  cancel(): void {
    if (this.isLoggingIn) {
      this.cleanup();
      this.emit("login-cancelled");
    }
  }

  /**
   * Clear Discord session data (logout)
   */
  async clearSession(): Promise<void> {
    const ses = session.fromPartition(this.DISCORD_PARTITION);
    await ses.clearStorageData();
    await ses.clearCache();
    console.log("[Discord Login] Session cleared");
  }

  /**
   * Check if we have a stored Discord session
   */
  async hasStoredSession(): Promise<boolean> {
    try {
      const ses = session.fromPartition(this.DISCORD_PARTITION);
      const cookies = await ses.cookies.get({ domain: "discord.com" });
      return cookies.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Clean up login resources
   */
  private cleanup(): void {
    this.isLoggingIn = false;

    if (this.loginTimeout) {
      clearTimeout(this.loginTimeout);
      this.loginTimeout = null;
    }

    // Remove the webRequest listeners
    try {
      const discordSession = session.fromPartition(this.DISCORD_PARTITION);
      discordSession.webRequest.onBeforeSendHeaders(null);
      discordSession.webRequest.onHeadersReceived(null);
    } catch {
      // Ignore errors during cleanup
    }

    if (this.loginWindow && !this.loginWindow.isDestroyed()) {
      this.loginWindow.close();
    }
    this.loginWindow = null;
  }
}

// Singleton instance
let discordLoginService: DiscordLoginService | null = null;

export function getDiscordLoginService(): DiscordLoginService {
  if (!discordLoginService) {
    discordLoginService = new DiscordLoginService();
  }
  return discordLoginService;
}
