import { join } from "path";
import { app } from "electron";

// Helper to get native binding path for both dev and production
function getNativeBindingPath(): string {
  const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;

  if (isDev) {
    // Development: use the local build
    return join(__dirname, "build/Release/imessage_native.node");
  } else {
    // Production: use extraResources
    const resourcesPath = process.resourcesPath || app.getAppPath();
    return join(resourcesPath, "native", "imessage_native.node");
  }
}

// Native binding types
export interface RegistrationData {
  deviceId: string;
  pushToken: string;
  certificateData: Buffer;
  validationData: Buffer;
  timestamp: Date;
  expiresAt: Date;
}

export interface SendMessageResult {
  success: boolean;
  messageId: string;
}

export interface IMessageNativeBinding {
  generateRegistrationData(): RegistrationData;
  validateRegistration(data: RegistrationData): boolean;
  refreshRegistration(): RegistrationData;
  connect(registration: RegistrationData): boolean;
  disconnect(): boolean;
  isConnected(): boolean;
  sendMessage(recipient: string, message: string): SendMessageResult;
  getMessages(): any[];
}

class IMessageNativeWrapper {
  private native: any;

  constructor() {
    try {
      // Load the native binding from appropriate location
      const bindingPath = getNativeBindingPath();
      console.log("[iMessage Native] Loading binding from:", bindingPath);
      const binding = require(bindingPath);
      this.native = new binding.IMessageNative();
    } catch (error) {
      console.error("Failed to load iMessage native binding:", error);
      throw new Error(
        "iMessage native binding not available. Please run npm run build:native",
      );
    }
  }

  /**
   * Generate new registration data for iMessage
   */
  async generateRegistrationData(): Promise<RegistrationData> {
    return new Promise((resolve, reject) => {
      try {
        const data = this.native.generateRegistrationData();
        resolve(data);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Validate registration data
   */
  async validateRegistration(data: RegistrationData): Promise<boolean> {
    return new Promise((resolve, reject) => {
      try {
        const isValid = this.native.validateRegistration(data);
        resolve(isValid);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Refresh existing registration
   */
  async refreshRegistration(): Promise<RegistrationData> {
    return new Promise((resolve, reject) => {
      try {
        const data = this.native.refreshRegistration();
        resolve(data);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Connect to iMessage with registration data
   */
  async connect(registration: RegistrationData): Promise<boolean> {
    return new Promise((resolve, reject) => {
      try {
        const connected = this.native.connect(registration);
        resolve(connected);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnect from iMessage
   */
  async disconnect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.native.disconnect();
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Check if connected to iMessage
   */
  isConnected(): boolean {
    try {
      return this.native.isConnected();
    } catch (error) {
      return false;
    }
  }

  /**
   * Send an iMessage
   */
  async sendMessage(
    recipient: string,
    message: string,
  ): Promise<SendMessageResult> {
    return new Promise((resolve, reject) => {
      try {
        const result = this.native.sendMessage(recipient, message);
        resolve(result);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Get recent messages
   */
  async getMessages(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      try {
        const messages = this.native.getMessages();
        resolve(messages);
      } catch (error) {
        reject(error);
      }
    });
  }
}

// Export singleton instance
let instance: IMessageNativeWrapper | null = null;

export function getIMessageNative(): IMessageNativeWrapper {
  if (!instance) {
    instance = new IMessageNativeWrapper();
  }
  return instance;
}

// Check if native binding is available
export function isNativeBindingAvailable(): boolean {
  try {
    const bindingPath = getNativeBindingPath();
    require.resolve(bindingPath);
    return true;
  } catch {
    return false;
  }
}
