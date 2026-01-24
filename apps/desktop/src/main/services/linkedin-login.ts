import { BrowserWindow, session } from 'electron';
import { EventEmitter } from 'events';

export interface LinkedInLoginResult {
  success: boolean;
  li_at?: string;        // LinkedIn authentication token cookie
  JSESSIONID?: string;   // Session ID cookie
  error?: string;
}

export interface LinkedInLoginEvents {
  'login-started': () => void;
  'login-success': (li_at: string, JSESSIONID: string) => void;
  'login-error': (error: string) => void;
  'login-cancelled': () => void;
}

/**
 * LinkedIn Browser Login Service
 *
 * Opens a BrowserWindow to LinkedIn's login page, allows the user to log in normally,
 * then extracts the authentication cookies from the browser session.
 *
 * Required cookies for mautrix-linkedin bridge:
 * - li_at: Authentication token cookie
 * - JSESSIONID: Session ID cookie
 *
 * NOTE: Credentials are captured in-memory only and passed directly to the caller.
 * They are NOT persisted to disk.
 */
export class LinkedInLoginService extends EventEmitter {
  private loginWindow: BrowserWindow | null = null;
  private isLoggingIn = false;
  private loginTimeout: NodeJS.Timeout | null = null;
  private capturedLiAt: string | null = null;
  private capturedJSessionId: string | null = null;
  private resolveLogin: ((result: LinkedInLoginResult) => void) | null = null;

  // LinkedIn session partition - keeps LinkedIn login isolated
  private readonly LINKEDIN_PARTITION = 'persist:linkedin-login';

  /**
   * Start the LinkedIn browser login flow
   * Captures cookies after successful login
   */
  async startBrowserLogin(): Promise<LinkedInLoginResult> {
    if (this.isLoggingIn) {
      return { success: false, error: 'Login already in progress' };
    }

    this.isLoggingIn = true;
    this.capturedLiAt = null;
    this.capturedJSessionId = null;
    this.emit('login-started');

    return new Promise(async (resolve) => {
      this.resolveLogin = resolve;

      try {
        // Get the session for LinkedIn partition
        const linkedInSession = session.fromPartition(this.LINKEDIN_PARTITION);

        // Clear cached data for fresh login
        await linkedInSession.clearStorageData();
        await linkedInSession.clearCache();

        // Use latest Chrome user agent
        const chromeUserAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
        linkedInSession.setUserAgent(chromeUserAgent);

        // Remove CSP restrictions for LinkedIn's login
        linkedInSession.webRequest.onHeadersReceived((details, callback) => {
          const responseHeaders = { ...details.responseHeaders };
          Object.keys(responseHeaders).forEach(key => {
            if (key.toLowerCase() === 'content-security-policy') {
              delete responseHeaders[key];
            }
          });
          callback({ responseHeaders });
        });

        // Create browser window for LinkedIn login
        this.loginWindow = new BrowserWindow({
          width: 900,
          height: 700,
          title: 'Sign in to LinkedIn',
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
        this.loginTimeout = setTimeout(() => {
          this.cleanup();
          const error = 'Login timed out';
          this.emit('login-error', error);
          if (this.resolveLogin) {
            this.resolveLogin({ success: false, error });
            this.resolveLogin = null;
          }
        }, 5 * 60 * 1000);

        // Handle window closed by user
        this.loginWindow.on('closed', () => {
          if (this.isLoggingIn && this.resolveLogin) {
            if (this.capturedLiAt && this.capturedJSessionId) {
              this.finishLogin();
            } else {
              this.cleanup();
              this.emit('login-cancelled');
              this.resolveLogin({ success: false, error: 'Login cancelled by user' });
              this.resolveLogin = null;
            }
          }
        });

        // Monitor navigation
        this.loginWindow.webContents.on('did-navigate', async (_, url) => {
          console.log(`[LinkedIn Login] Navigated to: ${url}`);

          // Check if user has reached the LinkedIn feed (logged in)
          if (this.isLoggedInUrl(url)) {
            console.log('[LinkedIn Login] User logged in, attempting cookie extraction...');
            await this.tryExtractCookies(linkedInSession);
          }
        });

        // Also check after page fully loads
        this.loginWindow.webContents.on('did-finish-load', async () => {
          const url = this.loginWindow?.webContents.getURL() || '';
          if (this.isLoggedInUrl(url)) {
            console.log('[LinkedIn Login] Page loaded, trying cookie extraction...');
            await this.tryExtractCookies(linkedInSession);
          }
        });

        // Allowed domains for LinkedIn login flow
        const allowedDomains = ['linkedin.com', 'microsoft.com', 'live.com', 'google.com', 'apple.com'];
        const isAllowedHost = (hostname: string, allowedDomain: string): boolean => {
          return hostname === allowedDomain || hostname.endsWith(`.${allowedDomain}`);
        };
        const isAllowedUrl = (urlStr: string): boolean => {
          try {
            const parsedUrl = new URL(urlStr);
            return allowedDomains.some(domain => isAllowedHost(parsedUrl.hostname, domain));
          } catch {
            return false;
          }
        };

        // Handle new window requests
        this.loginWindow.webContents.setWindowOpenHandler(({ url }) => {
          console.log('[LinkedIn Login] New window requested');
          if (isAllowedUrl(url)) {
            this.loginWindow?.loadURL(url);
          }
          return { action: 'deny' };
        });

        // Prevent navigation to external URLs
        this.loginWindow.webContents.on('will-navigate', (event, url) => {
          console.log('[LinkedIn Login] Navigation requested');
          if (!isAllowedUrl(url)) {
            console.log('[LinkedIn Login] Blocking external navigation');
            event.preventDefault();
          }
        });

        // Load LinkedIn login page
        this.loginWindow.loadURL('https://www.linkedin.com/login');
      } catch (error) {
        this.cleanup();
        const message = error instanceof Error ? error.message : 'Failed to start login';
        this.emit('login-error', message);
        if (this.resolveLogin) {
          this.resolveLogin({ success: false, error: message });
          this.resolveLogin = null;
        }
      }
    });
  }

  /**
   * Try to extract li_at and JSESSIONID cookies from the session
   */
  private async tryExtractCookies(linkedInSession: Electron.Session): Promise<void> {
    if (this.capturedLiAt && this.capturedJSessionId) return; // Already have both

    try {
      const cookies = await linkedInSession.cookies.get({ domain: '.linkedin.com' });

      // Look for li_at cookie
      const liAtCookie = cookies.find(c => c.name === 'li_at');
      if (liAtCookie && liAtCookie.value) {
        console.log('[LinkedIn Login] li_at cookie found!');
        this.capturedLiAt = liAtCookie.value;
      }

      // Look for JSESSIONID cookie
      const jsessionCookie = cookies.find(c => c.name === 'JSESSIONID');
      if (jsessionCookie && jsessionCookie.value) {
        console.log('[LinkedIn Login] JSESSIONID cookie found!');
        // JSESSIONID may be quoted, remove quotes if present
        this.capturedJSessionId = jsessionCookie.value.replace(/^"|"$/g, '');
      }

      // If we have both, finish
      if (this.capturedLiAt && this.capturedJSessionId) {
        console.log('[LinkedIn Login] Both cookies captured!');
        // Small delay to let page stabilize
        setTimeout(() => this.finishLogin(), 1000);
      } else {
        console.log(`[LinkedIn Login] Still waiting - li_at: ${!!this.capturedLiAt}, JSESSIONID: ${!!this.capturedJSessionId}`);
      }
    } catch (err) {
      console.log('[LinkedIn Login] Cookie extraction failed:', err);
    }
  }

  /**
   * Complete the login process
   */
  private finishLogin(): void {
    if (!this.capturedLiAt || !this.capturedJSessionId || !this.resolveLogin) return;

    const li_at = this.capturedLiAt;
    const JSESSIONID = this.capturedJSessionId;

    this.cleanup();
    this.emit('login-success', li_at, JSESSIONID);
    this.resolveLogin({
      success: true,
      li_at,
      JSESSIONID,
    });
    this.resolveLogin = null;
  }

  /**
   * Check if URL indicates successful login
   */
  private isLoggedInUrl(url: string): boolean {
    return (
      url.includes('linkedin.com/feed') ||
      url.includes('linkedin.com/mynetwork') ||
      url.includes('linkedin.com/messaging') ||
      url.includes('linkedin.com/notifications') ||
      url.includes('linkedin.com/jobs') ||
      url.includes('linkedin.com/in/') // User profile
    );
  }

  /**
   * Cancel the current login attempt
   */
  cancel(): void {
    if (this.isLoggingIn) {
      this.cleanup();
      this.emit('login-cancelled');
    }
  }

  /**
   * Clear LinkedIn session data (logout)
   */
  async clearSession(): Promise<void> {
    const ses = session.fromPartition(this.LINKEDIN_PARTITION);
    await ses.clearStorageData();
    await ses.clearCache();
    console.log('[LinkedIn Login] Session cleared');
  }

  /**
   * Check if we have a stored LinkedIn session
   */
  async hasStoredSession(): Promise<boolean> {
    try {
      const ses = session.fromPartition(this.LINKEDIN_PARTITION);
      const cookies = await ses.cookies.get({ domain: '.linkedin.com' });
      return cookies.some(c => c.name === 'li_at');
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
