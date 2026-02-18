import { BrowserWindow, session } from "electron";
import { EventEmitter } from "events";

export interface MessengerLoginResult {
  success: boolean;
  c_user?: string;
  xs?: string;
  datr?: string;
  sb?: string;
  error?: string;
}

export interface MessengerLoginEvents {
  "login-started": () => void;
  "login-success": (c_user: string, xs: string, datr: string, sb: string) => void;
  "login-error": (error: string) => void;
  "login-cancelled": () => void;
}

/**
 * Facebook Messenger Browser Login Service
 *
 * Opens a BrowserWindow to Facebook's login page, allows the user to log in normally,
 * then extracts the authentication cookies from the browser session.
 *
 * Required cookies for mautrix-meta bridge (Facebook mode):
 * - c_user: Facebook user ID
 * - xs: Session token
 * - datr: Browser tracking cookie
 * - sb: Session binding cookie
 */
export class MessengerLoginService extends EventEmitter {
  private loginWindow: BrowserWindow | null = null;
  private isLoggingIn = false;
  private loginTimeout: NodeJS.Timeout | null = null;
  private capturedCookies: Record<string, string> | null = null;
  private resolveLogin: ((result: MessengerLoginResult) => void) | null = null;

  private readonly MESSENGER_PARTITION = "persist:messenger-login";

  async startBrowserLogin(): Promise<MessengerLoginResult> {
    if (this.isLoggingIn) {
      return { success: false, error: "Login already in progress" };
    }

    this.isLoggingIn = true;
    this.capturedCookies = null;
    this.emit("login-started");

    return new Promise(async (resolve) => {
      this.resolveLogin = resolve;

      try {
        const messengerSession = session.fromPartition(this.MESSENGER_PARTITION);

        await messengerSession.clearStorageData();
        await messengerSession.clearCache();

        const chromeUserAgent =
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
        messengerSession.setUserAgent(chromeUserAgent);

        // Remove CSP restrictions for Facebook's login
        messengerSession.webRequest.onHeadersReceived((details, callback) => {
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
          title: "Sign in to Facebook Messenger",
          webPreferences: {
            partition: this.MESSENGER_PARTITION,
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
          console.log(`[Messenger Login] Navigated to: ${url}`);
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[Messenger Login] User logged in, attempting cookie extraction...",
            );
            await this.tryExtractCookies(messengerSession);
          }
        });

        this.loginWindow.webContents.on("did-finish-load", async () => {
          const url = this.loginWindow?.webContents.getURL() || "";
          if (this.isLoggedInUrl(url)) {
            console.log(
              "[Messenger Login] Page loaded, trying cookie extraction...",
            );
            await this.tryExtractCookies(messengerSession);
          }
        });

        // Allowed domains for Facebook login flow
        const allowedDomains = [
          "facebook.com",
          "messenger.com",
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
          console.log("[Messenger Login] New window requested");
          if (isAllowedUrl(url)) {
            this.loginWindow?.loadURL(url);
          }
          return { action: "deny" };
        });

        this.loginWindow.webContents.on("will-navigate", (event, url) => {
          console.log("[Messenger Login] Navigation requested");
          if (!isAllowedUrl(url)) {
            console.log("[Messenger Login] Blocking external navigation");
            event.preventDefault();
          }
        });

        // Load Facebook login page
        this.loginWindow.loadURL("https://www.facebook.com/login");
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
    messengerSession: Electron.Session,
  ): Promise<void> {
    if (this.capturedCookies) return;

    try {
      const cookies = await messengerSession.cookies.get({
        domain: ".facebook.com",
      });

      const cookieMap: Record<string, string> = {};
      const required = ["c_user", "xs", "datr", "sb"];

      for (const cookie of cookies) {
        if (required.includes(cookie.name) && cookie.value) {
          cookieMap[cookie.name] = cookie.value;
        }
      }

      // c_user and xs are required
      if (cookieMap.c_user && cookieMap.xs) {
        console.log("[Messenger Login] Required cookies extracted!");
        this.capturedCookies = cookieMap;

        setTimeout(() => {
          if (this.capturedCookies) {
            this.finishLogin();
          }
        }, 1500);
      } else {
        console.log(
          `[Messenger Login] Still waiting - c_user: ${!!cookieMap.c_user}, xs: ${!!cookieMap.xs}`,
        );
      }
    } catch (err) {
      console.log("[Messenger Login] Cookie extraction failed:", err);
    }
  }

  private finishLogin(): void {
    if (!this.capturedCookies || !this.resolveLogin) return;

    const { c_user, xs, datr, sb } = this.capturedCookies;

    this.cleanup();
    this.emit("login-success", c_user, xs, datr || "", sb || "");
    this.resolveLogin({
      success: true,
      c_user,
      xs,
      datr: datr || "",
      sb: sb || "",
    });
    this.resolveLogin = null;
  }

  private isLoggedInUrl(url: string): boolean {
    return (
      url.includes("facebook.com/") &&
      !url.includes("/login") &&
      !url.includes("/recover") &&
      !url.includes("/checkpoint")
    ) || url.includes("messenger.com/");
  }

  cancel(): void {
    if (this.isLoggingIn) {
      this.cleanup();
      this.emit("login-cancelled");
    }
  }

  async clearSession(): Promise<void> {
    const ses = session.fromPartition(this.MESSENGER_PARTITION);
    await ses.clearStorageData();
    await ses.clearCache();
    console.log("[Messenger Login] Session cleared");
  }

  async hasStoredSession(): Promise<boolean> {
    try {
      const ses = session.fromPartition(this.MESSENGER_PARTITION);
      const cookies = await ses.cookies.get({ domain: ".facebook.com" });
      return cookies.some((c) => c.name === "c_user");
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
      const messengerSession = session.fromPartition(this.MESSENGER_PARTITION);
      messengerSession.webRequest.onHeadersReceived(null);
    } catch {
      // Ignore errors during cleanup
    }

    if (this.loginWindow && !this.loginWindow.isDestroyed()) {
      this.loginWindow.close();
    }
    this.loginWindow = null;
  }
}

let messengerLoginService: MessengerLoginService | null = null;

export function getMessengerLoginService(): MessengerLoginService {
  if (!messengerLoginService) {
    messengerLoginService = new MessengerLoginService();
  }
  return messengerLoginService;
}
