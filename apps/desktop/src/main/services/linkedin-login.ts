import { BrowserWindow, session } from "electron";
import { EventEmitter } from "events";

export interface LinkedInLoginResult {
  success: boolean;
  cookie_header?: string; // Full cookie header for mautrix-linkedin
  x_li_track?: string; // X-LI-Track header
  x_li_page_instance?: string; // X-LI-Page-Instance header
  error?: string;
}

export interface LinkedInLoginEvents {
  "login-started": () => void;
  "login-success": (
    cookie_header: string,
    x_li_track: string,
    x_li_page_instance: string,
  ) => void;
  "login-error": (error: string) => void;
  "login-cancelled": () => void;
}

/**
 * LinkedIn Browser Login Service
 *
 * Opens a BrowserWindow to LinkedIn's login page, allows the user to log in normally,
 * then extracts the authentication cookies and required headers from the browser session.
 *
 * Required fields for mautrix-linkedin bridge:
 * - cookie_header: Full cookie string (must contain li_at and JSESSIONID)
 * - x_li_track: X-LI-Track header from LinkedIn API requests
 * - x_li_page_instance: X-LI-Page-Instance header from LinkedIn API requests
 *
 * NOTE: Credentials are captured in-memory only and passed directly to the caller.
 * They are NOT persisted to disk.
 */
export class LinkedInLoginService extends EventEmitter {
  private loginWindow: BrowserWindow | null = null;
  private isLoggingIn = false;
  private loginTimeout: NodeJS.Timeout | null = null;
  private capturedCookieHeader: string | null = null;
  private capturedXLiTrack: string | null = null;
  private capturedXLiPageInstance: string | null = null;
  private resolveLogin: ((result: LinkedInLoginResult) => void) | null = null;

  // LinkedIn session partition - keeps LinkedIn login isolated
  private readonly LINKEDIN_PARTITION = "persist:linkedin-login";

  /**
   * Start the LinkedIn browser login flow
   * Captures cookies and required headers after successful login
   */
  async startBrowserLogin(): Promise<LinkedInLoginResult> {
    if (this.isLoggingIn) {
      return { success: false, error: "Login already in progress" };
    }

    this.isLoggingIn = true;
    this.capturedCookieHeader = null;
    this.capturedXLiTrack = null;
    this.capturedXLiPageInstance = null;
    this.emit("login-started");

    return new Promise(async (resolve) => {
      this.resolveLogin = resolve;

      try {
        // Get the session for LinkedIn partition
        const linkedInSession = session.fromPartition(this.LINKEDIN_PARTITION);

        // Clear cached data for fresh login
        await linkedInSession.clearStorageData();
        await linkedInSession.clearCache();

        // Use latest Chrome user agent
        const chromeUserAgent =
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
        linkedInSession.setUserAgent(chromeUserAgent);

        // Remove CSP restrictions for LinkedIn's login
        linkedInSession.webRequest.onHeadersReceived((details, callback) => {
          const responseHeaders = { ...details.responseHeaders };
          Object.keys(responseHeaders).forEach((key) => {
            if (key.toLowerCase() === "content-security-policy") {
              delete responseHeaders[key];
            }
          });
          callback({ responseHeaders });
        });

        // Capture X-LI-Track and X-LI-Page-Instance headers from outgoing requests
        linkedInSession.webRequest.onSendHeaders(
          { urls: ["https://*.linkedin.com/*"] },
          (details) => {
            if (!details.requestHeaders) return;

            const headers = details.requestHeaders;
            for (const [name, value] of Object.entries(headers)) {
              const lowerName = name.toLowerCase();
              if (lowerName === "x-li-track" && value) {
                console.log("[LinkedIn Login] Captured X-LI-Track header");
                this.capturedXLiTrack = value;
              } else if (lowerName === "x-li-page-instance" && value) {
                console.log(
                  "[LinkedIn Login] Captured X-LI-Page-Instance header",
                );
                this.capturedXLiPageInstance = value;
              }
            }
          },
        );

        // Create browser window for LinkedIn login
        this.loginWindow = new BrowserWindow({
          width: 900,
          height: 700,
          title: "Sign in to LinkedIn",
          webPreferences: {
            partition: this.LINKEDIN_PARTITION,
            nodeIntegration: false,
            contextIsolation: true,
            webSecurity: true,
          },
          autoHideMenuBar: true,
          resizable: true,
          center: true,
        });

        // Set user agent on webContents too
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
            if (this.capturedCookieHeader) {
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
          console.log(`[LinkedIn Login] Navigated to: ${url}`);

          // Check if user has reached the LinkedIn feed (logged in)
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[LinkedIn Login] User logged in, attempting cookie extraction...",
            );
            await this.tryExtractCookies(linkedInSession);
          }
        });

        // Also check after page fully loads
        this.loginWindow.webContents.on("did-finish-load", async () => {
          const url = this.loginWindow?.webContents.getURL() || "";
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[LinkedIn Login] Page loaded, trying cookie extraction...",
            );
            await this.tryExtractCookies(linkedInSession);
          }
        });

        // Allowed domains for LinkedIn login flow
        const allowedDomains = [
          "linkedin.com",
          "microsoft.com",
          "live.com",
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

        // Handle new window requests
        this.loginWindow.webContents.setWindowOpenHandler(({ url }) => {
          console.log("[LinkedIn Login] New window requested");
          if (isAllowedUrl(url)) {
            this.loginWindow?.loadURL(url);
          }
          return { action: "deny" };
        });

        // Prevent navigation to external URLs
        this.loginWindow.webContents.on("will-navigate", (event, url) => {
          console.log("[LinkedIn Login] Navigation requested");
          if (!isAllowedUrl(url)) {
            console.log("[LinkedIn Login] Blocking external navigation");
            event.preventDefault();
          }
        });

        // Load LinkedIn login page
        this.loginWindow.loadURL("https://www.linkedin.com/login");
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
   * Try to extract cookies and build cookie_header from the session
   */
  private async tryExtractCookies(
    linkedInSession: Electron.Session,
  ): Promise<void> {
    if (this.capturedCookieHeader) return; // Already have it

    try {
      const cookies = await linkedInSession.cookies.get({
        domain: ".linkedin.com",
      });

      // Check for required cookies
      const hasLiAt = cookies.some((c) => c.name === "li_at" && c.value);
      const hasJSessionId = cookies.some(
        (c) => c.name === "JSESSIONID" && c.value,
      );

      if (hasLiAt && hasJSessionId) {
        // Build full cookie header string
        const cookieHeader = cookies
          .filter((c) => c.value) // Only include cookies with values
          .map((c) => {
            // JSESSIONID may be quoted, remove quotes if present
            const value =
              c.name === "JSESSIONID" ? c.value.replace(/^"|"$/g, "") : c.value;
            return `${c.name}=${value}`;
          })
          .join("; ");

        console.log("[LinkedIn Login] Cookie header built!");
        this.capturedCookieHeader = cookieHeader;

        // Small delay to let more requests fire and capture headers
        setTimeout(() => {
          if (this.capturedCookieHeader) {
            console.log(
              `[LinkedIn Login] Ready to finish - headers captured: X-LI-Track=${!!this.capturedXLiTrack}, X-LI-Page-Instance=${!!this.capturedXLiPageInstance}`,
            );
            this.finishLogin();
          }
        }, 2000); // Longer delay to capture headers from API requests
      } else {
        console.log(
          `[LinkedIn Login] Still waiting - li_at: ${hasLiAt}, JSESSIONID: ${hasJSessionId}`,
        );
      }
    } catch (err) {
      console.log("[LinkedIn Login] Cookie extraction failed:", err);
    }
  }

  /**
   * Complete the login process
   */
  private finishLogin(): void {
    if (!this.capturedCookieHeader || !this.resolveLogin) return;

    const cookie_header = this.capturedCookieHeader;
    const x_li_track = this.capturedXLiTrack || "";
    const x_li_page_instance = this.capturedXLiPageInstance || "";

    this.cleanup();
    this.emit("login-success", cookie_header, x_li_track, x_li_page_instance);
    this.resolveLogin({
      success: true,
      cookie_header,
      x_li_track,
      x_li_page_instance,
    });
    this.resolveLogin = null;
  }

  /**
   * Check if URL indicates successful login
   */
  private isLoggedInUrl(url: string): boolean {
    return (
      url.includes("linkedin.com/feed") ||
      url.includes("linkedin.com/mynetwork") ||
      url.includes("linkedin.com/messaging") ||
      url.includes("linkedin.com/notifications") ||
      url.includes("linkedin.com/jobs") ||
      url.includes("linkedin.com/in/") // User profile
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
   * Clear LinkedIn session data (logout)
   */
  async clearSession(): Promise<void> {
    const ses = session.fromPartition(this.LINKEDIN_PARTITION);
    await ses.clearStorageData();
    await ses.clearCache();
    console.log("[LinkedIn Login] Session cleared");
  }

  /**
   * Check if we have a stored LinkedIn session
   */
  async hasStoredSession(): Promise<boolean> {
    try {
      const ses = session.fromPartition(this.LINKEDIN_PARTITION);
      const cookies = await ses.cookies.get({ domain: ".linkedin.com" });
      return cookies.some((c) => c.name === "li_at");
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
      const linkedInSession = session.fromPartition(this.LINKEDIN_PARTITION);
      linkedInSession.webRequest.onHeadersReceived(null);
      linkedInSession.webRequest.onSendHeaders(null);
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
let linkedInLoginService: LinkedInLoginService | null = null;

export function getLinkedInLoginService(): LinkedInLoginService {
  if (!linkedInLoginService) {
    linkedInLoginService = new LinkedInLoginService();
  }
  return linkedInLoginService;
}
