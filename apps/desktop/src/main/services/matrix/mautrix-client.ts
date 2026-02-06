import { EventEmitter } from "events";

/**
 * Mautrix Bridge Provisioning Client
 * Communicates with mautrix bridges via their provisioning API
 * Used for WhatsApp, Signal, Telegram, Discord, Slack
 */

export interface MautrixBridgeConfig {
  bridgeUrl: string; // e.g., http://localhost:29318
  sharedSecret?: string; // Provisioning API shared secret
}

export interface QRCodeData {
  qrCode: string; // Base64 encoded QR code image or raw data
  timeout: number; // Seconds until QR expires
}

export interface LoginStatus {
  logged_in: boolean;
  phone?: string;
  username?: string;
  displayName?: string;
}

export class MautrixClient extends EventEmitter {
  private bridgeUrl: string;
  private sharedSecret: string;
  private pollInterval: NodeJS.Timeout | null = null;
  private userId: string = "";

  constructor(config: MautrixBridgeConfig) {
    super();
    this.bridgeUrl = config.bridgeUrl;
    this.sharedSecret = config.sharedSecret || "";
  }

  /**
   * Set the Matrix user ID for provisioning
   */
  setUserId(userId: string): void {
    this.userId = userId;
  }

  /**
   * Get authorization headers for provisioning API
   */
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.sharedSecret) {
      headers["Authorization"] = `Bearer ${this.sharedSecret}`;
    }
    return headers;
  }

  /**
   * Check if bridge is reachable
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.bridgeUrl}/_matrix/mau/bridge/v1/ping`,
        {
          method: "GET",
          headers: this.getHeaders(),
        },
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get current login status
   */
  async getLoginStatus(): Promise<LoginStatus> {
    try {
      const response = await fetch(
        `${this.bridgeUrl}/_matrix/provision/v1/whoami?user_id=${encodeURIComponent(this.userId)}`,
        {
          method: "GET",
          headers: this.getHeaders(),
        },
      );

      if (!response.ok) {
        return { logged_in: false };
      }

      const data = await response.json();
      return {
        logged_in:
          data.whatsapp?.logged_in ||
          data.signal?.logged_in ||
          data.telegram?.logged_in ||
          false,
        phone:
          data.whatsapp?.phone || data.signal?.phone || data.telegram?.phone,
        username: data.username,
        displayName: data.displayname,
      };
    } catch (error) {
      console.error("Error getting login status:", error);
      return { logged_in: false };
    }
  }

  /**
   * Start QR login for WhatsApp/Signal
   * Returns QR code data and starts polling for login completion
   */
  async startQRLogin(): Promise<void> {
    try {
      // Request login - this initiates QR code generation
      const response = await fetch(
        `${this.bridgeUrl}/_matrix/provision/v1/login`,
        {
          method: "POST",
          headers: this.getHeaders(),
          body: JSON.stringify({
            user_id: this.userId,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Failed to start login: ${error}`);
      }

      // Start polling for QR codes
      this.startQRPolling();
    } catch (error) {
      console.error("Error starting QR login:", error);
      this.emit("error", error);
      throw error;
    }
  }

  /**
   * Poll for QR code updates
   * mautrix bridges generate new QR codes periodically
   */
  private startQRPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
    }

    const poll = async () => {
      try {
        const response = await fetch(
          `${this.bridgeUrl}/_matrix/provision/v1/login/qr?user_id=${encodeURIComponent(this.userId)}`,
          {
            method: "GET",
            headers: this.getHeaders(),
          },
        );

        if (response.ok) {
          const data = await response.json();

          if (data.qr) {
            // Emit QR code for display
            this.emit("qr", {
              qrCode: data.qr,
              timeout: data.timeout || 60,
            } as QRCodeData);
          } else if (data.success || data.logged_in) {
            // Login successful
            this.stopQRPolling();
            this.emit("logged_in", {
              phone: data.phone,
              displayName: data.displayname,
            });
          }
        } else if (response.status === 404) {
          // No active login session
          this.stopQRPolling();
          this.emit("login_cancelled");
        }
      } catch (error) {
        console.error("Error polling QR:", error);
      }
    };

    // Poll every 2 seconds
    poll();
    this.pollInterval = setInterval(poll, 2000);

    // Stop polling after 5 minutes (QR codes typically expire)
    setTimeout(
      () => {
        if (this.pollInterval) {
          this.stopQRPolling();
          this.emit("qr_timeout");
        }
      },
      5 * 60 * 1000,
    );
  }

  /**
   * Stop QR polling
   */
  private stopQRPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

  /**
   * Cancel ongoing login
   */
  async cancelLogin(): Promise<void> {
    this.stopQRPolling();

    try {
      await fetch(`${this.bridgeUrl}/_matrix/provision/v1/login/cancel`, {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({
          user_id: this.userId,
        }),
      });
    } catch (error) {
      console.error("Error cancelling login:", error);
    }
  }

  /**
   * Logout from the bridge
   */
  async logout(): Promise<void> {
    this.stopQRPolling();

    try {
      const response = await fetch(
        `${this.bridgeUrl}/_matrix/provision/v1/logout`,
        {
          method: "POST",
          headers: this.getHeaders(),
          body: JSON.stringify({
            user_id: this.userId,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Failed to logout: ${error}`);
      }

      this.emit("logged_out");
    } catch (error) {
      console.error("Error logging out:", error);
      throw error;
    }
  }

  /**
   * Cleanup
   */
  destroy(): void {
    this.stopQRPolling();
    this.removeAllListeners();
  }
}

// Bridge-specific clients with correct endpoints
export class WhatsAppMautrixClient extends MautrixClient {
  constructor(sharedSecret?: string) {
    super({
      bridgeUrl: "http://localhost:29318",
      sharedSecret,
    });
  }
}

export class SignalMautrixClient extends MautrixClient {
  constructor(sharedSecret?: string) {
    super({
      bridgeUrl: "http://localhost:29322",
      sharedSecret,
    });
  }
}

export class TelegramMautrixClient extends MautrixClient {
  constructor(sharedSecret?: string) {
    super({
      bridgeUrl: "http://localhost:29321",
      sharedSecret,
    });
  }

  /**
   * Telegram uses phone number + code instead of QR
   */
  async startPhoneLogin(phoneNumber: string): Promise<void> {
    try {
      const response = await fetch(
        `${this["bridgeUrl"]}/_matrix/provision/v1/login/phone`,
        {
          method: "POST",
          headers: this["getHeaders"](),
          body: JSON.stringify({
            user_id: this["userId"],
            phone: phoneNumber,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Failed to start phone login: ${error}`);
      }

      this.emit("code_requested", { phone: phoneNumber });
    } catch (error) {
      console.error("Error starting phone login:", error);
      throw error;
    }
  }

  /**
   * Submit verification code
   */
  async submitCode(code: string): Promise<void> {
    try {
      const response = await fetch(
        `${this["bridgeUrl"]}/_matrix/provision/v1/login/code`,
        {
          method: "POST",
          headers: this["getHeaders"](),
          body: JSON.stringify({
            user_id: this["userId"],
            code,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Invalid code: ${error}`);
      }

      const data = await response.json();
      this.emit("logged_in", data);
    } catch (error) {
      console.error("Error submitting code:", error);
      throw error;
    }
  }
}

export class DiscordMautrixClient extends MautrixClient {
  constructor(sharedSecret?: string) {
    super({
      bridgeUrl: "http://localhost:29319",
      sharedSecret,
    });
  }

  /**
   * Discord uses token-based login
   */
  async loginWithToken(token: string): Promise<void> {
    try {
      const response = await fetch(
        `${this["bridgeUrl"]}/_matrix/provision/v1/login/token`,
        {
          method: "POST",
          headers: this["getHeaders"](),
          body: JSON.stringify({
            user_id: this["userId"],
            token,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Invalid token: ${error}`);
      }

      const data = await response.json();
      this.emit("logged_in", data);
    } catch (error) {
      console.error("Error logging in with token:", error);
      throw error;
    }
  }
}

export class SlackMautrixClient extends MautrixClient {
  constructor(sharedSecret?: string) {
    super({
      bridgeUrl: "http://localhost:29320",
      sharedSecret,
    });
  }

  /**
   * Slack uses OAuth token
   */
  async loginWithOAuth(token: string, cookieToken?: string): Promise<void> {
    try {
      const response = await fetch(
        `${this["bridgeUrl"]}/_matrix/provision/v1/login/token`,
        {
          method: "POST",
          headers: this["getHeaders"](),
          body: JSON.stringify({
            user_id: this["userId"],
            token,
            cookie_token: cookieToken,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Invalid token: ${error}`);
      }

      const data = await response.json();
      this.emit("logged_in", data);
    } catch (error) {
      console.error("Error logging in with OAuth:", error);
      throw error;
    }
  }
}
