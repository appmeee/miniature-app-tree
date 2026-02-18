import { BrowserWindow, session } from "electron";
import { EventEmitter } from "events";

export interface SlackLoginResult {
  success: boolean;
  token?: string; // xoxc-* token from Authorization header
  cookie?: string; // xoxd-* cookie from 'd' cookie
  teamId?: string;
  teamName?: string;
  error?: string;
}

export interface SlackLoginEvents {
  "login-started": () => void;
  "login-success": (token: string, teamId?: string) => void;
  "login-error": (error: string) => void;
  "login-cancelled": () => void;
}

/**
 * Slack Browser Login Service
 *
 * Opens a BrowserWindow to Slack's login page, allows the user to log in normally,
 * then extracts the authentication token from the browser session.
 *
 * Slack tokens are captured from:
 * 1. The `d` cookie (contains xoxd-* token)
 * 2. API requests with Authorization header (xoxc-* tokens)
 *
 * This mirrors the Discord login approach for consistency.
 */
export class SlackLoginService extends EventEmitter {
  private loginWindow: BrowserWindow | null = null;
  private isLoggingIn = false;
  private loginTimeout: NodeJS.Timeout | null = null;
  private capturedToken: string | null = null; // xoxc-* token
  private capturedCookie: string | null = null; // xoxd-* cookie
  private capturedTeamId: string | null = null;
  private resolveLogin: ((result: SlackLoginResult) => void) | null = null;

  // Slack session partition - keeps Slack login isolated
  private readonly SLACK_PARTITION = "persist:slack-login";

  /**
   * Start the Slack browser login flow
   * Captures the token from cookies or Authorization header
   */
  async startBrowserLogin(): Promise<SlackLoginResult> {
    if (this.isLoggingIn) {
      return { success: false, error: "Login already in progress" };
    }

    this.isLoggingIn = true;
    this.capturedToken = null;
    this.capturedCookie = null;
    this.capturedTeamId = null;
    this.emit("login-started");

    return new Promise(async (resolve) => {
      this.resolveLogin = resolve;

      try {
        // Get the session for Slack partition
        const slackSession = session.fromPartition(this.SLACK_PARTITION);

        // Clear cached data that might have "browser blocked" state
        await slackSession.clearStorageData();
        await slackSession.clearCache();

        // Use latest Chrome user agent - Slack checks version numbers
        const chromeUserAgent =
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
        slackSession.setUserAgent(chromeUserAgent);

        // Remove CSP restrictions for Slack's login
        slackSession.webRequest.onHeadersReceived((details, callback) => {
          const responseHeaders = { ...details.responseHeaders };
          Object.keys(responseHeaders).forEach((key) => {
            if (key.toLowerCase() === "content-security-policy") {
              delete responseHeaders[key];
            }
          });
          callback({ responseHeaders });
        });

        // Intercept API requests to capture tokens
        slackSession.webRequest.onBeforeSendHeaders(
          { urls: ["https://*.slack.com/api/*", "https://slack.com/api/*"] },
          (details, callback) => {
            const authHeader = details.requestHeaders["Authorization"];

            // Slack uses "Bearer xoxc-..." or "Bearer xoxb-..." tokens
            if (
              authHeader &&
              authHeader.startsWith("Bearer ") &&
              !this.capturedToken
            ) {
              const token = authHeader.replace("Bearer ", "");
              if (
                token.startsWith("xoxc-") ||
                token.startsWith("xoxb-") ||
                token.startsWith("xoxp-")
              ) {
                console.log(
                  "[Slack Login] Token captured from Authorization header!",
                );
                this.capturedToken = token;

                // Extract team ID from URL if present
                const teamMatch = details.url.match(/team=([A-Z0-9]+)/i);
                if (teamMatch) {
                  this.capturedTeamId = teamMatch[1];
                }

                // Give a small delay then close
                setTimeout(() => {
                  this.finishLogin();
                }, 1500);
              }
            }

            callback({ requestHeaders: details.requestHeaders });
          },
        );

        // Create browser window for Slack login
        this.loginWindow = new BrowserWindow({
          width: 900,
          height: 700,
          title: "Sign in to Slack",
          webPreferences: {
            partition: this.SLACK_PARTITION,
            nodeIntegration: false,
            contextIsolation: true,
            webSecurity: true,
          },
          autoHideMenuBar: true,
          resizable: true,
          center: true,
        });

        // Set user agent on webContents too (belt and suspenders)
        this.loginWindow.webContents.setUserAgent(chromeUserAgent);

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
            if (this.capturedToken) {
              this.finishLogin();
            } else {
              this.cleanup();
              this.emit("login-cancelled");
              this.resolveLogin({
                success: false,
                error: "Login cancelled by user",
              });
              this.resolveLogin = null;
            }
          }
        });

        // Monitor navigation
        this.loginWindow.webContents.on("did-navigate", async (_, url) => {
          console.log(`[Slack Login] Navigated to: ${url}`);

          // Check if user has reached the Slack app (logged in)
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[Slack Login] User logged in, attempting credential capture...",
            );
            await this.tryExtractCredentials(slackSession);
          }
        });

        // Also check after page fully loads
        this.loginWindow.webContents.on("did-finish-load", async () => {
          const url = this.loginWindow?.webContents.getURL() || "";
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[Slack Login] Page loaded, trying credential extraction...",
            );
            await this.tryExtractCredentials(slackSession);
          }
        });

        // Helper to safely check if a hostname matches an allowed domain
        const isAllowedHost = (
          hostname: string,
          allowedDomain: string,
        ): boolean => {
          return (
            hostname === allowedDomain || hostname.endsWith(`.${allowedDomain}`)
          );
        };

        // Allowed domains for Slack login flow
        const allowedDomains = [
          "slack.com",
          "google.com",
          "apple.com",
          "microsoft.com",
          "microsoftonline.com",
          "live.com",
        ];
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

        // Handle new window requests - keep them in this window instead of opening Safari
        this.loginWindow.webContents.setWindowOpenHandler(({ url }) => {
          console.log("[Slack Login] New window requested");
          // Load the URL in the same window instead of opening a new one
          if (isAllowedUrl(url)) {
            this.loginWindow?.loadURL(url);
          }
          return { action: "deny" };
        });

        // Prevent navigation to external URLs from opening Safari
        this.loginWindow.webContents.on("will-navigate", (event, url) => {
          console.log("[Slack Login] Navigation requested");
          // Allow Slack and OAuth provider URLs, block others
          if (!isAllowedUrl(url)) {
            console.log("[Slack Login] Blocking external navigation");
            event.preventDefault();
          }
        });

        // Load Slack login page
        this.loginWindow.loadURL("https://slack.com/signin");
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
   * Try to extract xoxd-* cookie from the 'd' cookie
   */
  private async tryExtractCookieFromSession(
    slackSession: Electron.Session,
  ): Promise<void> {
    if (this.capturedCookie) return; // Already have it

    try {
      const cookies = await slackSession.cookies.get({ domain: ".slack.com" });

      // Look for the 'd' cookie which contains the xoxd token
      const dCookie = cookies.find((c) => c.name === "d");
      if (dCookie && dCookie.value) {
        console.log(
          "[Slack Login] Raw d cookie value:",
          dCookie.value.substring(0, 50) + "...",
        );

        // The 'd' cookie value may be URL-encoded
        // Try to decode it first
        let cookieValue = dCookie.value;
        try {
          cookieValue = decodeURIComponent(dCookie.value);
        } catch {
          // Already decoded or invalid encoding, use as-is
        }

        // Extract xoxd-* token - include base64 characters: A-Za-z0-9+/= and possibly URL-encoded variants
        // The regex needs to capture the full xoxd token including padding (=) and + characters
        const cookieMatch = cookieValue.match(/xoxd-[A-Za-z0-9+/=_-]+/);
        if (cookieMatch) {
          console.log(
            "[Slack Login] xoxd cookie extracted! Length:",
            cookieMatch[0].length,
          );
          this.capturedCookie = cookieMatch[0];
        } else {
          // If no match, the entire cookie value might be the xoxd token
          if (cookieValue.startsWith("xoxd-")) {
            console.log("[Slack Login] Using full d cookie as xoxd token");
            this.capturedCookie = cookieValue;
          }
        }
      }
    } catch (err) {
      console.log("[Slack Login] Cookie extraction failed:", err);
    }
  }

  /**
   * Try to extract xoxc-* token from page localStorage (localConfig_v2)
   */
  private async tryExtractTokenFromPage(): Promise<void> {
    if (!this.loginWindow || this.loginWindow.isDestroyed()) return;
    if (this.capturedToken) return; // Already have it

    try {
      // Execute JS in the Slack context to get xoxc-* token from localConfig_v2
      const token = await this.loginWindow.webContents.executeJavaScript(`
        (function() {
          // Primary method: localConfig_v2 as documented by mautrix
          try {
            const localConfig = localStorage.getItem('localConfig_v2');
            if (localConfig) {
              const config = JSON.parse(localConfig);
              if (config.teams) {
                // Get token from first team
                const teamIds = Object.keys(config.teams);
                for (const teamId of teamIds) {
                  const team = config.teams[teamId];
                  if (team.token && team.token.startsWith('xoxc-')) {
                    return team.token;
                  }
                }
              }
            }
          } catch (e) {
            console.log('localConfig_v2 parse error:', e);
          }

          // Fallback: search all localStorage for xoxc token
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            const value = localStorage.getItem(key);
            if (value && value.includes('xoxc-')) {
              const match = value.match(/xoxc-[A-Za-z0-9\\/-]+/);
              if (match) return match[0];
            }
          }

          // Try window.boot_data if available
          if (window.boot_data && window.boot_data.api_token) {
            const token = window.boot_data.api_token;
            if (token.startsWith('xoxc-')) return token;
          }

          return null;
        })()
      `);

      if (token) {
        console.log("[Slack Login] xoxc token extracted from page!");
        this.capturedToken = token;
      }
    } catch (err) {
      console.log("[Slack Login] Page token extraction failed:", err);
    }
  }

  /**
   * Try to extract both token and cookie, then finish if we have both
   */
  private async tryExtractCredentials(
    slackSession: Electron.Session,
  ): Promise<void> {
    await this.tryExtractCookieFromSession(slackSession);
    await this.tryExtractTokenFromPage();

    if (this.capturedToken && this.capturedCookie) {
      console.log("[Slack Login] Both token and cookie captured!");
      this.finishLogin();
    } else {
      console.log(
        `[Slack Login] Still waiting - token: ${!!this.capturedToken}, cookie: ${!!this.capturedCookie}`,
      );
    }
  }

  /**
   * Complete the login process - requires both token AND cookie
   */
  private finishLogin(): void {
    if (!this.capturedToken || !this.capturedCookie || !this.resolveLogin)
      return;

    const token = this.capturedToken;
    const cookie = this.capturedCookie;
    const teamId = this.capturedTeamId;

    this.cleanup();
    this.emit("login-success", token, teamId || undefined);
    this.resolveLogin({
      success: true,
      token,
      cookie,
      teamId: teamId || undefined,
    });
    this.resolveLogin = null;
  }

  /**
   * Check if URL indicates successful login
   */
  private isLoggedInUrl(url: string): boolean {
    return (
      url.includes("app.slack.com/client") ||
      url.includes("app.slack.com/huddle") ||
      url.includes(".slack.com/messages") ||
      url.includes(".slack.com/archives") ||
      // Handle workspace-specific URLs
      /https:\/\/[a-z0-9-]+\.slack\.com\/(?!signin|workspace-signin)/.test(url)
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
   * Clear Slack session data (logout)
   */
  async clearSession(): Promise<void> {
    const ses = session.fromPartition(this.SLACK_PARTITION);
    await ses.clearStorageData();
    await ses.clearCache();
    console.log("[Slack Login] Session cleared");
  }

  /**
   * Check if we have a stored Slack session
   */
  async hasStoredSession(): Promise<boolean> {
    try {
      const ses = session.fromPartition(this.SLACK_PARTITION);
      const cookies = await ses.cookies.get({ domain: ".slack.com" });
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

    // Remove webRequest listeners
    try {
      const slackSession = session.fromPartition(this.SLACK_PARTITION);
      slackSession.webRequest.onBeforeSendHeaders(null);
      slackSession.webRequest.onHeadersReceived(null);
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
let slackLoginService: SlackLoginService | null = null;

export function getSlackLoginService(): SlackLoginService {
  if (!slackLoginService) {
    slackLoginService = new SlackLoginService();
  }
  return slackLoginService;
}
