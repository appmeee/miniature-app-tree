import { BrowserWindow, session } from "electron";
import { EventEmitter } from "events";

export interface InstagramLoginResult {
  success: boolean;
  sessionid?: string;
  csrftoken?: string;
  mid?: string;
  ig_did?: string;
  ds_user_id?: string;
  error?: string;
}

export interface InstagramLoginEvents {
  "login-started": () => void;
  "login-success": (
    sessionid: string,
    csrftoken: string,
    mid: string,
    ig_did: string,
    ds_user_id: string,
  ) => void;
  "login-error": (error: string) => void;
  "login-cancelled": () => void;
}

/**
 * Instagram Browser Login Service
 *
 * Opens a BrowserWindow to Instagram's login page, allows the user to log in normally,
 * then extracts the authentication cookies from the browser session.
 *
 * Required cookies for mautrix-meta bridge (Instagram mode):
 * - sessionid: Session identifier
 * - csrftoken: CSRF protection token
 * - mid: Machine ID
 * - ig_did: Device ID
 * - ds_user_id: User ID
 */
export class InstagramLoginService extends EventEmitter {
  private loginWindow: BrowserWindow | null = null;
  private isLoggingIn = false;
  private loginTimeout: NodeJS.Timeout | null = null;
  private capturedCookies: Record<string, string> | null = null;
  private resolveLogin: ((result: InstagramLoginResult) => void) | null = null;

  private readonly INSTAGRAM_PARTITION = "persist:instagram-login";

  async startBrowserLogin(): Promise<InstagramLoginResult> {
    if (this.isLoggingIn) {
      return { success: false, error: "Login already in progress" };
    }

    this.isLoggingIn = true;
    this.capturedCookies = null;
    this.emit("login-started");

    return new Promise(async (resolve) => {
      this.resolveLogin = resolve;

      try {
        const instagramSession = session.fromPartition(this.INSTAGRAM_PARTITION);

        await instagramSession.clearStorageData();
        await instagramSession.clearCache();

        const chromeUserAgent =
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
        instagramSession.setUserAgent(chromeUserAgent);

        // Remove CSP restrictions for Instagram's login
        instagramSession.webRequest.onHeadersReceived((details, callback) => {
          const responseHeaders = { ...details.responseHeaders };
          Object.keys(responseHeaders).forEach((key) => {
            if (key.toLowerCase() === "content-security-policy") {
              delete responseHeaders[key];
            }
          });
          callback({ responseHeaders });
        });

        this.loginWindow = new BrowserWindow({
          width: 900,
          height: 700,
          title: "Sign in to Instagram",
          webPreferences: {
            partition: this.INSTAGRAM_PARTITION,
            nodeIntegration: false,
            contextIsolation: true,
            webSecurity: true,
          },
          autoHideMenuBar: true,
          resizable: true,
          center: true,
        });

        this.loginWindow.webContents.setUserAgent(chromeUserAgent);

        // 5 minute timeout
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

        this.loginWindow.on("closed", () => {
          if (this.isLoggingIn && this.resolveLogin) {
            if (this.capturedCookies) {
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

        this.loginWindow.webContents.on("did-navigate", async (_, url) => {
          console.log(`[Instagram Login] Navigated to: ${url}`);
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[Instagram Login] User logged in, attempting cookie extraction...",
            );
            await this.tryExtractCookies(instagramSession);
          }
        });

        this.loginWindow.webContents.on("did-finish-load", async () => {
          const url = this.loginWindow?.webContents.getURL() || "";
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[Instagram Login] Page loaded, trying cookie extraction...",
            );
            await this.tryExtractCookies(instagramSession);
          }
        });

        // Allowed domains for Instagram login flow
        const allowedDomains = [
          "instagram.com",
          "facebook.com",
          "fbcdn.net",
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

        this.loginWindow.webContents.setWindowOpenHandler(({ url }) => {
          console.log("[Instagram Login] New window requested");
          if (isAllowedUrl(url)) {
            this.loginWindow?.loadURL(url);
          }
          return { action: "deny" };
        });

        this.loginWindow.webContents.on("will-navigate", (event, url) => {
          console.log("[Instagram Login] Navigation requested");
          if (!isAllowedUrl(url)) {
            console.log("[Instagram Login] Blocking external navigation");
            event.preventDefault();
          }
        });

        // Load Instagram login page
        this.loginWindow.loadURL("https://www.instagram.com/accounts/login/");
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

  private async tryExtractCookies(
    instagramSession: Electron.Session,
  ): Promise<void> {
    if (this.capturedCookies) return;

    try {
      const cookies = await instagramSession.cookies.get({
        domain: ".instagram.com",
      });

      const cookieMap: Record<string, string> = {};
      const wanted = ["sessionid", "csrftoken", "mid", "ig_did", "ds_user_id"];

      for (const cookie of cookies) {
        if (wanted.includes(cookie.name) && cookie.value) {
          cookieMap[cookie.name] = cookie.value;
        }
      }

      // sessionid is required for authentication
      if (cookieMap.sessionid) {
        console.log("[Instagram Login] Required cookies extracted!");
        this.capturedCookies = cookieMap;

        setTimeout(() => {
          if (this.capturedCookies) {
            this.finishLogin();
          }
        }, 1500);
      } else {
        console.log(
          `[Instagram Login] Still waiting - sessionid: ${!!cookieMap.sessionid}`,
        );
      }
    } catch (err) {
      console.log("[Instagram Login] Cookie extraction failed:", err);
    }
  }

  private finishLogin(): void {
    if (!this.capturedCookies || !this.resolveLogin) return;

    const { sessionid, csrftoken, mid, ig_did, ds_user_id } =
      this.capturedCookies;

    this.cleanup();
    this.emit(
      "login-success",
      sessionid,
      csrftoken || "",
      mid || "",
      ig_did || "",
      ds_user_id || "",
    );
    this.resolveLogin({
      success: true,
      sessionid,
      csrftoken: csrftoken || "",
      mid: mid || "",
      ig_did: ig_did || "",
      ds_user_id: ds_user_id || "",
    });
    this.resolveLogin = null;
  }

  private isLoggedInUrl(url: string): boolean {
    return (
      url.includes("instagram.com/") &&
      !url.includes("/accounts/login") &&
      !url.includes("/challenge") &&
      !url.includes("/accounts/password")
    );
  }

  cancel(): void {
    if (this.isLoggingIn) {
      this.cleanup();
      this.emit("login-cancelled");
    }
  }

  async clearSession(): Promise<void> {
    const ses = session.fromPartition(this.INSTAGRAM_PARTITION);
    await ses.clearStorageData();
    await ses.clearCache();
    console.log("[Instagram Login] Session cleared");
  }

  async hasStoredSession(): Promise<boolean> {
    try {
      const ses = session.fromPartition(this.INSTAGRAM_PARTITION);
      const cookies = await ses.cookies.get({ domain: ".instagram.com" });
      return cookies.some((c) => c.name === "sessionid");
    } catch {
      return false;
    }
  }

  private cleanup(): void {
    this.isLoggingIn = false;

    if (this.loginTimeout) {
      clearTimeout(this.loginTimeout);
      this.loginTimeout = null;
    }

    try {
      const instagramSession = session.fromPartition(this.INSTAGRAM_PARTITION);
      instagramSession.webRequest.onHeadersReceived(null);
    } catch {
      // Ignore errors during cleanup
    }

    if (this.loginWindow && !this.loginWindow.isDestroyed()) {
      this.loginWindow.close();
    }
    this.loginWindow = null;
  }
}

let instagramLoginService: InstagramLoginService | null = null;

export function getInstagramLoginService(): InstagramLoginService {
  if (!instagramLoginService) {
    instagramLoginService = new InstagramLoginService();
  }
  return instagramLoginService;
}
