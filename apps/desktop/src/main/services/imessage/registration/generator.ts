import { IMessageRegistrationProvider } from "./provider";
import { RegistrationData } from "../native";
import { generateSecureToken } from "./crypto";

export interface RegistrationOptions {
  forceNew?: boolean;
  skipValidation?: boolean;
}

export class RegistrationGenerator {
  private provider: IMessageRegistrationProvider;

  constructor(provider: IMessageRegistrationProvider) {
    this.provider = provider;
  }

  /**
   * Generate or retrieve registration data
   */
  async getRegistration(
    options: RegistrationOptions = {},
  ): Promise<RegistrationData> {
    if (!options.forceNew) {
      // Try to get existing valid registration
      const existing = await this.provider.getStoredRegistration();
      if (existing && !options.skipValidation) {
        const isValid = await this.provider.validateRegistration(existing);
        if (isValid) {
          return existing;
        }
      } else if (existing && options.skipValidation) {
        return existing;
      }
    }

    // Generate new registration
    const registration = await this.provider.generateRegistrationData();
    await this.provider.storeRegistration(registration);
    return registration;
  }

  /**
   * Generate a shareable registration token
   */
  async generateShareableToken(
    registration: RegistrationData,
  ): Promise<string> {
    // Create a shareable token that includes encrypted registration data
    const token = {
      version: "1.0",
      deviceId: registration.deviceId,
      data: Buffer.concat([
        registration.certificateData,
        registration.validationData,
      ]).toString("base64"),
      pushToken: registration.pushToken,
      expiresAt: registration.expiresAt,
      shareId: generateSecureToken(16),
    };

    // Return base64 encoded token
    return Buffer.from(JSON.stringify(token)).toString("base64");
  }

  /**
   * Parse a shareable registration token
   */
  async parseShareableToken(token: string): Promise<Partial<RegistrationData>> {
    try {
      const decoded = Buffer.from(token, "base64").toString("utf8");
      const parsed = JSON.parse(decoded);

      if (parsed.version !== "1.0") {
        throw new Error("Unsupported token version");
      }

      // Extract registration data from token
      const dataBuffer = Buffer.from(parsed.data, "base64");
      const halfLength = Math.floor(dataBuffer.length / 2);

      return {
        deviceId: parsed.deviceId,
        pushToken: parsed.pushToken,
        certificateData: dataBuffer.slice(0, halfLength),
        validationData: dataBuffer.slice(halfLength),
        expiresAt: new Date(parsed.expiresAt),
      };
    } catch (error) {
      throw new Error("Invalid registration token");
    }
  }

  /**
   * Validate a registration token hasn't expired
   */
  isTokenExpired(registration: Partial<RegistrationData>): boolean {
    if (!registration.expiresAt) {
      return true;
    }
    return new Date(registration.expiresAt) < new Date();
  }

  /**
   * Calculate remaining validity time
   */
  getTimeUntilExpiry(registration: RegistrationData): number {
    const expiryTime = new Date(registration.expiresAt).getTime();
    const now = Date.now();
    return Math.max(0, expiryTime - now);
  }

  /**
   * Format expiry time for display
   */
  formatExpiryTime(registration: RegistrationData): string {
    const remaining = this.getTimeUntilExpiry(registration);

    if (remaining === 0) {
      return "Expired";
    }

    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days} day${days > 1 ? "s" : ""}`;
    } else if (hours > 0) {
      return `${hours} hour${hours > 1 ? "s" : ""} ${minutes} minute${minutes > 1 ? "s" : ""}`;
    } else {
      return `${minutes} minute${minutes > 1 ? "s" : ""}`;
    }
  }
}
