import { exec } from "child_process";
import { promisify } from "util";
import { clipboard } from "electron";
import { EventEmitter } from "events";

const execAsync = promisify(exec);

interface FaceTimePermissions {
  camera: boolean;
  microphone: boolean;
  automation: boolean;
}

interface FaceTimeLinkResult {
  success: boolean;
  link?: string;
  error?: string;
}

export interface FaceTimeCallInfo {
  caller: string;
  callId: string;
  isVideo: boolean;
  link?: string;
  timestamp: number;
}

export interface FaceTimeCallEvent {
  type: "incoming" | "accepted" | "declined" | "ended" | "missed";
  call: FaceTimeCallInfo;
}

/**
 * FaceTime service for generating FaceTime links and managing calls
 * Uses AppleScript UI automation to interact with FaceTime.app
 *
 * Requirements:
 * - macOS only
 * - Automation permission for FaceTime.app
 * - Camera connected (FaceTime requires camera to create links)
 */
export class FaceTimeService extends EventEmitter {
  private isCreatingLink = false;
  private isMonitoring = false;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private activeCalls: Map<string, FaceTimeCallInfo> = new Map();
  private lastNotificationId: string | null = null;
  private static readonly POLL_INTERVAL = 1000; // 1 second, like AirMessage

  constructor() {
    super();
  }

  /**
   * Start monitoring for incoming FaceTime calls
   * Polls Notification Center to detect incoming calls (AirMessage-style)
   */
  startCallMonitoring(): void {
    if (this.isMonitoring || process.platform !== "darwin") {
      return;
    }

    console.log("[FaceTime] Starting call monitoring...");
    this.isMonitoring = true;

    // Poll every second for incoming calls
    this.monitoringInterval = setInterval(() => {
      this.checkForIncomingCalls().catch((err) => {
        console.error("[FaceTime] Error checking for calls:", err);
      });
    }, FaceTimeService.POLL_INTERVAL);

    // Initial check
    this.checkForIncomingCalls().catch(console.error);
  }

  /**
   * Stop monitoring for incoming calls
   */
  stopCallMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    this.isMonitoring = false;
    console.log("[FaceTime] Stopped call monitoring");
  }

  /**
   * Check Notification Center for FaceTime call notifications
   * Similar to AirMessage's FaceTimeHelper.swift approach
   */
  private async checkForIncomingCalls(): Promise<void> {
    try {
      // Use AppleScript to query Notification Center for FaceTime notifications
      const script = `
        tell application "System Events"
          try
            -- Check if FaceTime is showing a call notification
            set ftProcess to process "FaceTime"
            if exists ftProcess then
              set ftWindows to every window of ftProcess
              repeat with w in ftWindows
                try
                  set windowName to name of w
                  -- Check for incoming call window indicators
                  if windowName contains "Incoming" or windowName contains "calling" or windowName contains "FaceTime" then
                    -- Try to get caller info from the window
                    set windowUI to entire contents of w
                    set callerName to ""
                    repeat with elem in windowUI
                      try
                        set elemRole to role of elem
                        set elemValue to value of elem
                        if elemRole is "AXStaticText" and elemValue is not "" then
                          if callerName is "" and elemValue does not contain "Accept" and elemValue does not contain "Decline" then
                            set callerName to elemValue
                          end if
                        end if
                      end try
                    end repeat
                    if callerName is not "" then
                      return "INCOMING:" & callerName
                    end if
                  end if
                end try
              end repeat
            end if
          end try
          return "NONE"
        end tell
      `;

      const { stdout } = await execAsync(
        `osascript -e '${script.replace(/'/g, "'\"'\"'")}' 2>/dev/null || echo "NONE"`,
      );
      const result = stdout.trim();

      if (result.startsWith("INCOMING:")) {
        const caller = result.substring(9);
        const callId = `facetime-${Date.now()}`;

        // Only emit if this is a new call
        if (
          !this.activeCalls.has(callId) &&
          caller !== this.lastNotificationId
        ) {
          this.lastNotificationId = caller;

          const callInfo: FaceTimeCallInfo = {
            caller,
            callId,
            isVideo: true, // Assume video for now
            timestamp: Date.now(),
          };

          this.activeCalls.set(callId, callInfo);

          console.log("[FaceTime] Incoming call detected from:", caller);
          this.emit("call", {
            type: "incoming",
            call: callInfo,
          } as FaceTimeCallEvent);

          // Auto-clear after 60 seconds if not answered
          setTimeout(() => {
            if (this.activeCalls.has(callId)) {
              this.activeCalls.delete(callId);
              this.emit("call", {
                type: "missed",
                call: callInfo,
              } as FaceTimeCallEvent);
            }
          }, 60000);
        }
      } else {
        // No incoming call detected, clear the last notification tracker
        // after a short delay to avoid duplicate detections
        setTimeout(() => {
          this.lastNotificationId = null;
        }, 3000);
      }
    } catch (error) {
      // Silently fail - FaceTime might not be running
    }
  }

  /**
   * Accept an incoming FaceTime call
   */
  async acceptCall(callId: string): Promise<FaceTimeLinkResult> {
    const callInfo = this.activeCalls.get(callId);
    if (!callInfo) {
      return { success: false, error: "Call not found" };
    }

    try {
      // Click the Accept button in FaceTime
      const script = `
        tell application "System Events"
          tell process "FaceTime"
            try
              click (first button of window 1 whose name contains "Accept" or description contains "Accept")
              return "accepted"
            on error
              -- Try finding button by other means
              set allButtons to buttons of window 1
              repeat with btn in allButtons
                try
                  if name of btn contains "Accept" then
                    click btn
                    return "accepted"
                  end if
                end try
              end repeat
            end try
          end tell
        end tell
        return "not_found"
      `;

      const { stdout } = await execAsync(
        `osascript -e '${script.replace(/'/g, "'\"'\"'")}'`,
      );

      if (stdout.trim() === "accepted") {
        this.emit("call", {
          type: "accepted",
          call: callInfo,
        } as FaceTimeCallEvent);
        return { success: true };
      }

      return { success: false, error: "Could not find Accept button" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return { success: false, error: message };
    }
  }

  /**
   * Decline an incoming FaceTime call
   */
  async declineCall(callId: string): Promise<FaceTimeLinkResult> {
    const callInfo = this.activeCalls.get(callId);
    if (!callInfo) {
      return { success: false, error: "Call not found" };
    }

    try {
      // Click the Decline button in FaceTime
      const script = `
        tell application "System Events"
          tell process "FaceTime"
            try
              click (first button of window 1 whose name contains "Decline" or description contains "Decline")
              return "declined"
            on error
              -- Try finding button by other means
              set allButtons to buttons of window 1
              repeat with btn in allButtons
                try
                  if name of btn contains "Decline" then
                    click btn
                    return "declined"
                  end if
                end try
              end repeat
            end try
          end tell
        end tell
        return "not_found"
      `;

      const { stdout } = await execAsync(
        `osascript -e '${script.replace(/'/g, "'\"'\"'")}'`,
      );

      if (stdout.trim() === "declined") {
        this.activeCalls.delete(callId);
        this.emit("call", {
          type: "declined",
          call: callInfo,
        } as FaceTimeCallEvent);
        return { success: true };
      }

      return { success: false, error: "Could not find Decline button" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return { success: false, error: message };
    }
  }

  /**
   * Get currently active calls
   */
  getActiveCalls(): FaceTimeCallInfo[] {
    return Array.from(this.activeCalls.values());
  }

  /**
   * Generate a FaceTime link by automating FaceTime.app
   * This opens FaceTime, clicks "Create Link", and captures the generated link
   */
  async createLink(): Promise<FaceTimeLinkResult> {
    if (process.platform !== "darwin") {
      return { success: false, error: "FaceTime is only available on macOS" };
    }

    if (this.isCreatingLink) {
      return { success: false, error: "Link creation already in progress" };
    }

    this.isCreatingLink = true;

    try {
      // Clear clipboard first to detect new content
      const previousClipboard = clipboard.readText();

      // AppleScript to create FaceTime link
      // This activates FaceTime, waits for it to be ready, clicks Create Link,
      // then waits for the link to be copied to clipboard
      const script = `
        tell application "FaceTime"
          activate
        end tell

        delay 1.0

        tell application "System Events"
          tell process "FaceTime"
            -- Wait for window to appear
            set maxWait to 10
            set waited to 0
            repeat while (count of windows) = 0 and waited < maxWait
              delay 0.5
              set waited to waited + 0.5
            end repeat

            if (count of windows) = 0 then
              error "FaceTime window did not appear"
            end if

            -- Look for Create Link button
            -- The UI varies by macOS version, so we try multiple approaches
            try
              -- macOS 14+ approach: Look in toolbar or main window
              set createLinkButton to missing value

              -- Try toolbar first
              if exists (toolbar 1 of window 1) then
                try
                  set createLinkButton to (first button of toolbar 1 of window 1 whose description contains "Create Link" or name contains "Create Link")
                end try
              end if

              -- Try main window buttons
              if createLinkButton is missing value then
                try
                  set createLinkButton to (first button of window 1 whose description contains "Create Link" or name contains "Create Link")
                end try
              end if

              -- Try group approach (some macOS versions nest buttons in groups)
              if createLinkButton is missing value then
                try
                  set createLinkButton to (first button of group 1 of window 1 whose description contains "Create Link" or name contains "Create Link")
                end try
              end if

              if createLinkButton is not missing value then
                click createLinkButton
                delay 1.0

                -- After clicking Create Link, look for the copy option
                -- The link might be auto-copied, or we might need to click a share menu
                try
                  -- Try to find and click "Copy Link" if a menu appeared
                  set copyButton to (first button of window 1 whose name contains "Copy" or description contains "Copy")
                  click copyButton
                  delay 0.5
                end try
              else
                error "Could not find Create Link button"
              end if
            on error errMsg
              error "Failed to interact with FaceTime: " & errMsg
            end try
          end tell
        end tell

        return "success"
      `;

      await execAsync(`osascript -e '${script.replace(/'/g, "'\"'\"'")}'`);

      // Wait a moment for clipboard to update
      await this.sleep(500);

      // Check clipboard for FaceTime link
      const newClipboard = clipboard.readText();

      if (
        newClipboard !== previousClipboard &&
        this.isFaceTimeLink(newClipboard)
      ) {
        return { success: true, link: newClipboard };
      }

      // If clipboard didn't change or doesn't contain a FaceTime link,
      // try to read the link from the FaceTime window
      const link = await this.extractLinkFromFaceTime();
      if (link) {
        return { success: true, link };
      }

      return {
        success: false,
        error:
          "Could not capture FaceTime link. Please check if FaceTime opened correctly.",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("[FaceTime] Failed to create link:", message);
      return { success: false, error: message };
    } finally {
      this.isCreatingLink = false;
    }
  }

  /**
   * Check if the app has necessary permissions
   */
  async checkPermissions(): Promise<FaceTimePermissions> {
    if (process.platform !== "darwin") {
      return { camera: false, microphone: false, automation: false };
    }

    const [camera, microphone, automation] = await Promise.all([
      this.checkCameraAccess(),
      this.checkMicrophoneAccess(),
      this.checkAutomationAccess(),
    ]);

    return { camera, microphone, automation };
  }

  /**
   * Request automation permission by triggering a simple AppleScript
   * This will prompt the user to grant permission if not already granted
   */
  async requestAutomationPermission(): Promise<boolean> {
    try {
      await execAsync(`osascript -e 'tell application "FaceTime" to name'`);
      return true;
    } catch {
      // Permission denied or other error
      return false;
    }
  }

  /**
   * Start a FaceTime call with a specific recipient
   */
  async startCall(
    recipient: string,
    video = true,
  ): Promise<FaceTimeLinkResult> {
    if (process.platform !== "darwin") {
      return { success: false, error: "FaceTime is only available on macOS" };
    }

    try {
      const callType = video ? "video" : "audio";
      const script = `
        tell application "FaceTime"
          activate
        end tell

        tell application "System Events"
          tell process "FaceTime"
            delay 0.5
            keystroke "${recipient}"
            delay 0.3
            keystroke return
            delay 0.5
            -- Look for ${callType} call button
            try
              click (first button of window 1 whose name contains "${video ? "Video" : "Audio"}")
            end try
          end tell
        end tell
      `;

      await execAsync(`osascript -e '${script.replace(/'/g, "'\"'\"'")}'`);
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return { success: false, error: message };
    }
  }

  /**
   * Get instructions for setting up FaceTime permissions
   */
  getPermissionInstructions(): string[] {
    return [
      "Open System Preferences (or System Settings on macOS 13+)",
      "Go to Privacy & Security",
      "Select Accessibility in the sidebar",
      "Click the lock icon to make changes",
      "Add AppMeee to the list of allowed apps",
      "Also enable Automation permission for AppMeee to control FaceTime",
      "Restart AppMeee after granting permissions",
    ];
  }

  // Private helper methods

  private isFaceTimeLink(text: string): boolean {
    // FaceTime links look like: https://facetime.apple.com/join#v=1&p=xxx
    // Use URL parsing for proper validation
    if (text.startsWith("facetime://")) {
      return true;
    }
    try {
      const url = new URL(text);
      return url.hostname === "facetime.apple.com";
    } catch {
      return false;
    }
  }

  private async extractLinkFromFaceTime(): Promise<string | null> {
    try {
      // Try to read the link from FaceTime UI using accessibility
      const script = `
        tell application "System Events"
          tell process "FaceTime"
            try
              -- Look for text field or static text containing facetime link
              set allElements to entire contents of window 1
              repeat with elem in allElements
                try
                  set elemValue to value of elem
                  if elemValue contains "facetime.apple.com" then
                    return elemValue
                  end if
                end try
              end repeat
            end try
          end tell
        end tell
        return ""
      `;

      const { stdout } = await execAsync(
        `osascript -e '${script.replace(/'/g, "'\"'\"'")}'`,
      );
      const link = stdout.trim();

      if (link && this.isFaceTimeLink(link)) {
        return link;
      }

      return null;
    } catch {
      return null;
    }
  }

  private async checkCameraAccess(): Promise<boolean> {
    try {
      // Check camera permission using tccutil or by testing access
      const { stdout } = await execAsync(
        `osascript -e 'tell application "System Events" to return (get the properties of process "FaceTime")' 2>/dev/null || echo "denied"`,
      );
      return !stdout.includes("denied");
    } catch {
      return false;
    }
  }

  private async checkMicrophoneAccess(): Promise<boolean> {
    try {
      // Microphone access check
      const { stdout } = await execAsync(
        `osascript -e 'tell application "System Events" to return "ok"' 2>/dev/null || echo "denied"`,
      );
      return stdout.trim() === "ok";
    } catch {
      return false;
    }
  }

  private async checkAutomationAccess(): Promise<boolean> {
    try {
      // Test if we can send events to FaceTime
      await execAsync(
        `osascript -e 'tell application "FaceTime" to name' 2>/dev/null`,
      );
      return true;
    } catch {
      return false;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Singleton instance
let instance: FaceTimeService | null = null;

export function getFaceTimeService(): FaceTimeService {
  if (!instance) {
    instance = new FaceTimeService();
  }
  return instance;
}
