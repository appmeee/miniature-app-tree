import { exec } from "child_process";
import { promisify } from "util";
import { app } from "electron";

const execAsync = promisify(exec);

export interface MacAuthStatus {
  hasFullDiskAccess: boolean;
  hasAutomationPermission: boolean;
  hasContactsAccess: boolean;
  isSIPEnabled: boolean;
}

export class MacAuthManager {
  /**
   * Check all required permissions
   */
  async checkPermissions(): Promise<MacAuthStatus> {
    const status: MacAuthStatus = {
      hasFullDiskAccess: await this.checkFullDiskAccess(),
      hasAutomationPermission: await this.checkAutomationPermission(),
      hasContactsAccess: await this.checkContactsAccess(),
      isSIPEnabled: await this.checkSIPStatus(),
    };

    return status;
  }

  /**
   * Check if app has Full Disk Access
   */
  private async checkFullDiskAccess(): Promise<boolean> {
    try {
      // Try to access a protected directory
      const protectedPath = `${process.env.HOME}/Library/Messages/chat.db`;
      await execAsync(`test -r "${protectedPath}"`);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if app has automation permission for Messages
   */
  private async checkAutomationPermission(): Promise<boolean> {
    try {
      await execAsync(
        `osascript -e 'tell application "Messages" to get version'`,
      );
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if app has contacts access
   */
  async checkContactsAccess(): Promise<boolean> {
    try {
      await execAsync(
        `osascript -e 'tell application "Contacts" to count of people'`,
      );
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check System Integrity Protection status
   */
  private async checkSIPStatus(): Promise<boolean> {
    try {
      const { stdout } = await execAsync("csrutil status");
      return stdout.includes("enabled");
    } catch {
      return true; // Assume enabled if check fails
    }
  }

  /**
   * Request Full Disk Access
   */
  async requestFullDiskAccess(): Promise<void> {
    // Open System Preferences to Full Disk Access
    await execAsync(
      `open "x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles"`,
    );
  }

  /**
   * Request automation permission
   */
  async requestAutomationPermission(): Promise<void> {
    // Open System Preferences to Automation
    await execAsync(
      `open "x-apple.systempreferences:com.apple.preference.security?Privacy_Automation"`,
    );
  }

  /**
   * Request contacts permission by triggering the system dialog
   */
  async requestContactsAccess(): Promise<boolean> {
    try {
      // This AppleScript triggers the contacts permission dialog
      // and returns the count if permission is granted
      await execAsync(
        `osascript -e 'tell application "Contacts" to count of people'`,
      );
      return true;
    } catch {
      // If denied, open System Preferences to Contacts
      await execAsync(
        `open "x-apple.systempreferences:com.apple.preference.security?Privacy_Contacts"`,
      );
      return false;
    }
  }

  /**
   * Get app code signature
   */
  async getCodeSignature(): Promise<string> {
    try {
      const appPath = app.getPath("exe");
      const { stdout } = await execAsync(`codesign -dv "${appPath}" 2>&1`);

      // Extract identifier
      const match = stdout.match(/Identifier=(.+)/);
      return match ? match[1] : "unknown";
    } catch {
      return "unsigned";
    }
  }

  /**
   * Check if running on supported macOS version
   */
  isSupportedMacOSVersion(): boolean {
    const version =
      process.platform === "darwin"
        ? require("os").release().split(".").map(Number)
        : [];

    if (version.length < 2) return false;

    // macOS 10.14 (Mojave) or later
    const major = version[0];
    // minor version reserved for future version-specific checks
    void version[1];

    // Darwin kernel versions:
    // 18.x = macOS 10.14 (Mojave)
    // 19.x = macOS 10.15 (Catalina)
    // 20.x = macOS 11.x (Big Sur)
    // 21.x = macOS 12.x (Monterey)
    // 22.x = macOS 13.x (Ventura)
    // 23.x = macOS 14.x (Sonoma)

    return major >= 18;
  }

  /**
   * Get detailed system information
   */
  async getSystemInfo(): Promise<{
    macOSVersion: string;
    architecture: string;
    secureBootEnabled: boolean;
  }> {
    try {
      const { stdout: versionOutput } = await execAsync(
        "sw_vers -productVersion",
      );
      const { stdout: archOutput } = await execAsync("uname -m");
      const { stdout: secureBootOutput } = await execAsync(
        "nvram -x | grep secure-boot",
      );

      return {
        macOSVersion: versionOutput.trim(),
        architecture: archOutput.trim(),
        secureBootEnabled: secureBootOutput.includes("secure-boot"),
      };
    } catch (error) {
      return {
        macOSVersion: "unknown",
        architecture: process.arch,
        secureBootEnabled: false,
      };
    }
  }

  /**
   * Enable assistive access for the app
   */
  async enableAssistiveAccess(): Promise<void> {
    const appPath = app.getPath("exe");

    try {
      // This requires admin privileges
      await execAsync(
        `osascript -e 'do shell script "sqlite3 /Library/Application\\\\ Support/com.apple.TCC/TCC.db \\"INSERT OR REPLACE INTO access VALUES(\\'kTCCServiceAccessibility\\',\\'${appPath}\\',0,1,1,NULL,NULL,NULL,\\'UNUSED\\',NULL,0,1638307200);\\"" with administrator privileges'`,
      );
    } catch (error) {
      console.error("Failed to enable assistive access:", error);
      throw new Error("Admin privileges required to enable assistive access");
    }
  }
}
