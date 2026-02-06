import {
  getIMessageNative,
  isNativeBindingAvailable,
  RegistrationData,
} from "../native";
import { EventEmitter } from "events";
import { encryptData, decryptData } from "./crypto";
import Store from "electron-store";

export interface RegistrationProvider {
  generateRegistrationData(): Promise<RegistrationData>;
  validateRegistration(data: RegistrationData): Promise<boolean>;
  refreshRegistration(): Promise<RegistrationData>;
  getStoredRegistration(): Promise<RegistrationData | null>;
  storeRegistration(data: RegistrationData): Promise<void>;
  clearRegistration(): Promise<void>;
}

export class IMessageRegistrationProvider
  extends EventEmitter
  implements RegistrationProvider
{
  private native: ReturnType<typeof getIMessageNative> | null = null;
  private store: Store;
  private refreshTimer: NodeJS.Timeout | null = null;

  constructor() {
    super();

    // Initialize secure storage
    this.store = new Store({
      name: "imessage-registration",
      encryptionKey:
        process.env.REGISTRATION_ENCRYPTION_KEY || "default-encryption-key",
    });

    // Check if native binding is available
    if (!isNativeBindingAvailable()) {
      console.warn(
        "iMessage native binding not available. Some features may be limited.",
      );
    }
  }

  async initialize(): Promise<void> {
    try {
      this.native = getIMessageNative();

      // Check for existing registration
      const storedRegistration = await this.getStoredRegistration();
      if (storedRegistration) {
        const isValid = await this.validateRegistration(storedRegistration);
        if (isValid) {
          this.setupAutoRefresh(storedRegistration);
          this.emit("registration:restored", storedRegistration);
        } else {
          // Registration expired, generate new one
          await this.generateAndStore();
        }
      }
    } catch (error) {
      console.error("Failed to initialize registration provider:", error);
      this.emit("error", error);
    }
  }

  async generateRegistrationData(): Promise<RegistrationData> {
    if (!this.native) {
      throw new Error("Native binding not initialized");
    }

    try {
      const registrationData = await this.native.generateRegistrationData();
      this.emit("registration:generated", registrationData);
      return registrationData;
    } catch (error) {
      console.error("Failed to generate registration data:", error);
      this.emit("error", error);
      throw error;
    }
  }

  async validateRegistration(data: RegistrationData): Promise<boolean> {
    if (!this.native) {
      return false;
    }

    try {
      // Check expiry
      if (new Date(data.expiresAt) < new Date()) {
        return false;
      }

      // Validate with native
      return await this.native.validateRegistration(data);
    } catch (error) {
      console.error("Failed to validate registration:", error);
      return false;
    }
  }

  async refreshRegistration(): Promise<RegistrationData> {
    if (!this.native) {
      throw new Error("Native binding not initialized");
    }

    try {
      const newRegistration = await this.native.refreshRegistration();
      await this.storeRegistration(newRegistration);
      this.setupAutoRefresh(newRegistration);
      this.emit("registration:refreshed", newRegistration);
      return newRegistration;
    } catch (error) {
      console.error("Failed to refresh registration:", error);
      this.emit("error", error);
      throw error;
    }
  }

  async getStoredRegistration(): Promise<RegistrationData | null> {
    try {
      const encrypted = this.store.get("registration") as string | undefined;
      if (!encrypted) {
        return null;
      }

      const decrypted = await decryptData(encrypted);
      const registration = JSON.parse(decrypted);

      // Convert dates back from JSON
      registration.timestamp = new Date(registration.timestamp);
      registration.expiresAt = new Date(registration.expiresAt);

      // Convert base64 back to Buffer
      if (registration.certificateData) {
        registration.certificateData = Buffer.from(
          registration.certificateData,
          "base64",
        );
      }
      if (registration.validationData) {
        registration.validationData = Buffer.from(
          registration.validationData,
          "base64",
        );
      }

      return registration;
    } catch (error) {
      console.error("Failed to get stored registration:", error);
      return null;
    }
  }

  async storeRegistration(data: RegistrationData): Promise<void> {
    try {
      // Convert Buffers to base64 for JSON serialization
      const toStore = {
        ...data,
        certificateData: data.certificateData
          ? data.certificateData.toString("base64")
          : undefined,
        validationData: data.validationData
          ? data.validationData.toString("base64")
          : undefined,
      };

      const encrypted = await encryptData(JSON.stringify(toStore));
      this.store.set("registration", encrypted);
      this.emit("registration:stored", data);
    } catch (error) {
      console.error("Failed to store registration:", error);
      throw error;
    }
  }

  async clearRegistration(): Promise<void> {
    this.stopAutoRefresh();
    this.store.delete("registration");
    this.emit("registration:cleared");
  }

  private async generateAndStore(): Promise<RegistrationData> {
    const registration = await this.generateRegistrationData();
    await this.storeRegistration(registration);
    this.setupAutoRefresh(registration);
    return registration;
  }

  private setupAutoRefresh(registration: RegistrationData): void {
    this.stopAutoRefresh();

    // Calculate time until refresh needed (12 hours before expiry)
    const expiryTime = new Date(registration.expiresAt).getTime();
    const refreshTime = expiryTime - 12 * 60 * 60 * 1000; // 12 hours before expiry
    const now = Date.now();

    if (refreshTime > now) {
      const timeout = refreshTime - now;
      this.refreshTimer = setTimeout(async () => {
        try {
          await this.refreshRegistration();
        } catch (error) {
          console.error("Auto-refresh failed:", error);
          this.emit("error", error);
        }
      }, timeout);
    }
  }

  private stopAutoRefresh(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  destroy(): void {
    this.stopAutoRefresh();
    this.removeAllListeners();
  }
}
